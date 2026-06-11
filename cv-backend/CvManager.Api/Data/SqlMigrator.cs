using System.Data.Common;
using System.Reflection;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;

namespace CvManager.Data;

// Minimal SQL migration runner: applies the embedded V*.sql scripts in version order
// and records them in a schema_history table.
public static class SqlMigrator
{
    private const string MigrationsMarker = ".Migrations.";

    public static void Migrate(AppDbContext context, ILogger logger)
    {
        var connection = context.Database.GetDbConnection();
        var wasClosed = connection.State != System.Data.ConnectionState.Open;
        if (wasClosed)
        {
            connection.Open();
        }

        try
        {
            EnsureHistoryTable(context);
            var applied = GetAppliedVersions(context);
            var assembly = typeof(SqlMigrator).Assembly;

            foreach (var migration in DiscoverMigrations(assembly))
            {
                if (applied.Contains(migration.FileName))
                {
                    continue;
                }

                var sql = ReadResource(assembly, migration.ResourceName);
                ApplyMigration(connection, migration, sql);
                logger.LogInformation("Applied migration {Migration}", migration.FileName);
            }
        }
        finally
        {
            if (wasClosed)
            {
                connection.Close();
            }
        }
    }

    // Finds the embedded V*.sql migration scripts, ordered by version then file name.
    private static List<Migration> DiscoverMigrations(Assembly assembly)
    {
        return assembly.GetManifestResourceNames()
            .Where(name => name.Contains(MigrationsMarker, StringComparison.Ordinal)
                && name.EndsWith(".sql", StringComparison.OrdinalIgnoreCase))
            .Select(name => new Migration(name, FileNameOf(name)))
            .OrderBy(migration => migration.Version)
            .ThenBy(migration => migration.FileName, StringComparer.Ordinal)
            .ToList();
    }

    // Runs one migration's SQL and records it in schema_history within a single transaction,
    // so a failure leaves neither the schema change nor its history row behind.
    private static void ApplyMigration(DbConnection connection, Migration migration, string sql)
    {
        using var transaction = connection.BeginTransaction();

        using (var command = connection.CreateCommand())
        {
            command.Transaction = transaction;
            command.CommandText = sql;
            command.ExecuteNonQuery();
        }

        using (var record = connection.CreateCommand())
        {
            record.Transaction = transaction;
            record.CommandText = "INSERT INTO schema_history (version) VALUES (@version)";
            var parameter = record.CreateParameter();
            parameter.ParameterName = "version";
            parameter.Value = migration.FileName;
            record.Parameters.Add(parameter);
            record.ExecuteNonQuery();
        }

        transaction.Commit();
    }

    private static void EnsureHistoryTable(AppDbContext context)
    {
        context.Database.ExecuteSqlRaw(
            "CREATE TABLE IF NOT EXISTS schema_history (" +
            "version VARCHAR(200) PRIMARY KEY, " +
            "applied_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    }

    private static HashSet<string> GetAppliedVersions(AppDbContext context)
    {
        var connection = context.Database.GetDbConnection();
        using var command = connection.CreateCommand();
        command.CommandText = "SELECT version FROM schema_history";
        using var reader = command.ExecuteReader();
        var versions = new HashSet<string>(StringComparer.Ordinal);
        while (reader.Read())
        {
            versions.Add(reader.GetString(0));
        }
        return versions;
    }

    private static string ReadResource(Assembly assembly, string resourceName)
    {
        using var stream = assembly.GetManifestResourceStream(resourceName)
            ?? throw new InvalidOperationException($"Migration resource not found: {resourceName}");
        using var streamReader = new StreamReader(stream);
        return streamReader.ReadToEnd();
    }

    private static string FileNameOf(string resourceName)
    {
        var index = resourceName.IndexOf(MigrationsMarker, StringComparison.Ordinal);
        return resourceName[(index + MigrationsMarker.Length)..];
    }

    private sealed record Migration(string ResourceName, string FileName)
    {
        public int Version { get; } = ParseVersion(FileName);

        private static int ParseVersion(string fileName)
        {
            var match = Regex.Match(fileName, @"^V(\d+)");
            return match.Success ? int.Parse(match.Groups[1].Value) : int.MaxValue;
        }
    }
}
