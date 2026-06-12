using CvManager.Admin.Model;
using CvManager.Ai.Model;
using CvManager.Cvs.Model;
using CvManager.Users.Model;
using Microsoft.EntityFrameworkCore;

namespace CvManager.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }

    public DbSet<UserAccount> Users => Set<UserAccount>();

    public DbSet<Role> Roles => Set<Role>();

    public DbSet<Cv> Cvs => Set<Cv>();

    public DbSet<AppSetting> AppSettings => Set<AppSetting>();

    public DbSet<AiSuggestion> AiSuggestions => Set<AiSuggestion>();

    public DbSet<AiTokenUsage> AiTokenUsages => Set<AiTokenUsage>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<UserAccount>(entity =>
        {
            entity.ToTable("user_account");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasColumnName("id").ValueGeneratedOnAdd();
            entity.Property(x => x.Email).HasColumnName("email").HasMaxLength(255).IsRequired();
            entity.HasIndex(x => x.Email).IsUnique();
            entity.Property(x => x.DisplayName).HasColumnName("display_name").HasMaxLength(255).IsRequired();
            entity.Property(x => x.PasswordHash).HasColumnName("password_hash").HasMaxLength(255).IsRequired();
            entity.Property(x => x.CreatedAt).HasColumnName("created_at")
                .HasColumnType("timestamp without time zone").IsRequired();
            entity.Property(x => x.DeletedAt).HasColumnName("deleted_at")
                .HasColumnType("timestamp without time zone").IsRequired(false);
        });

        modelBuilder.Entity<Cv>(entity =>
        {
            entity.ToTable("cv");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasColumnName("id").ValueGeneratedOnAdd();
            entity.Property(x => x.OwnerUserId).HasColumnName("owner_user_id").IsRequired();
            entity.Property(x => x.Title).HasColumnName("title").HasMaxLength(255).IsRequired();
            entity.Property(x => x.Content).HasColumnName("content")
                .HasColumnType("jsonb").IsRequired().HasDefaultValueSql("'{}'");
            entity.Property(x => x.IsArchived).HasColumnName("is_archived").IsRequired();
            entity.Property(x => x.CreatedAt).HasColumnName("created_at")
                .HasColumnType("timestamp without time zone").IsRequired();
            entity.Property(x => x.UpdatedAt).HasColumnName("updated_at")
                .HasColumnType("timestamp without time zone").IsRequired();
            entity.Property(x => x.DeletedAt).HasColumnName("deleted_at")
                .HasColumnType("timestamp without time zone").IsRequired(false);
            entity.HasOne(x => x.Owner).WithMany().HasForeignKey(x => x.OwnerUserId).IsRequired();
            entity.HasIndex(x => x.OwnerUserId).HasDatabaseName("idx_cv_owner_user_id");
        });

        modelBuilder.Entity<AppSetting>(entity =>
        {
            entity.ToTable("app_setting");
            entity.HasKey(x => x.Key);
            entity.Property(x => x.Key).HasColumnName("setting_key").HasMaxLength(100).ValueGeneratedNever();
            entity.Property(x => x.Value).HasColumnName("setting_value").HasColumnType("text").IsRequired();
            entity.Property(x => x.Description).HasColumnName("description").HasMaxLength(500);
        });

        modelBuilder.Entity<AiSuggestion>(entity =>
        {
            entity.ToTable("ai_suggestion");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasColumnName("id").ValueGeneratedOnAdd();
            entity.Property(x => x.CvId).HasColumnName("cv_id").IsRequired();
            entity.Property(x => x.ActionType).HasColumnName("action_type")
                .HasMaxLength(100).HasConversion<string>().IsRequired();
            entity.Property(x => x.OriginalText).HasColumnName("original_text").HasColumnType("text").IsRequired();
            entity.Property(x => x.SuggestedText).HasColumnName("suggested_text").HasColumnType("text").IsRequired();
            entity.Property(x => x.Status).HasColumnName("status").HasMaxLength(50).IsRequired();
            entity.Property(x => x.CreatedAt).HasColumnName("created_at")
                .HasColumnType("timestamp without time zone").IsRequired();
            entity.HasOne(x => x.Cv).WithMany().HasForeignKey(x => x.CvId).IsRequired();
            entity.HasIndex(x => x.CvId).HasDatabaseName("idx_ai_suggestion_cv_id");
        });

        modelBuilder.Entity<AiTokenUsage>(entity =>
        {
            entity.ToTable("ai_token_usage");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasColumnName("id").ValueGeneratedOnAdd();
            entity.Property(x => x.UserId).HasColumnName("user_id").IsRequired();
            entity.Property(x => x.ActionType).HasColumnName("action_type")
                .HasMaxLength(100).HasConversion<string>().IsRequired();
            entity.Property(x => x.Model).HasColumnName("model").HasMaxLength(200).IsRequired();
            entity.Property(x => x.PromptTokens).HasColumnName("prompt_tokens").IsRequired();
            entity.Property(x => x.CompletionTokens).HasColumnName("completion_tokens").IsRequired();
            entity.Property(x => x.TotalTokens).HasColumnName("total_tokens").IsRequired();
            entity.Property(x => x.CvId).HasColumnName("cv_id").IsRequired(false);
            entity.Property(x => x.Status).HasColumnName("status").HasMaxLength(50).IsRequired();
            entity.Property(x => x.CreatedAt).HasColumnName("created_at")
                .HasColumnType("timestamp without time zone").IsRequired();
            entity.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).IsRequired();
            entity.HasOne(x => x.Cv).WithMany().HasForeignKey(x => x.CvId).IsRequired(false);
            entity.HasIndex(x => x.UserId).HasDatabaseName("idx_ai_token_usage_user_id");
            entity.HasIndex(x => x.CreatedAt).HasDatabaseName("idx_ai_token_usage_created_at");
        });

        modelBuilder.Entity<Role>(entity =>
        {
            entity.ToTable("role");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Id).HasColumnName("id").ValueGeneratedOnAdd();
            entity.Property(x => x.Name).HasColumnName("name").HasMaxLength(50).IsRequired();
            entity.HasIndex(x => x.Name).IsUnique();

            entity.HasMany(x => x.Users)
                .WithMany(x => x.Roles)
                .UsingEntity<Dictionary<string, object>>(
                    "user_role",
                    right => right.HasOne<UserAccount>().WithMany().HasForeignKey("user_id"),
                    left => left.HasOne<Role>().WithMany().HasForeignKey("role_id"),
                    join => 
                    {
                        join.ToTable("user_role");
                        join.HasKey("user_id", "role_id");
                    });
        });
    }

    public override int SaveChanges()
    {
        ApplyTimestamps();
        return base.SaveChanges();
    }

    public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        ApplyTimestamps();
        return base.SaveChangesAsync(cancellationToken);
    }

    // Mirrors the JPA @PrePersist / @PreUpdate lifecycle hooks on the entities.
    private void ApplyTimestamps()
    {
        var now = DateTime.SpecifyKind(DateTime.Now, DateTimeKind.Unspecified);
        foreach (var entry in ChangeTracker.Entries())
        {
            switch (entry.State)
            {
                case EntityState.Added when entry.Entity is UserAccount user:
                    if (user.CreatedAt == default)
                    {
                        user.CreatedAt = now;
                    }
                    break;
                case EntityState.Added when entry.Entity is Cv cv:
                    if (cv.CreatedAt == default)
                    {
                        cv.CreatedAt = now;
                    }
                    if (cv.UpdatedAt == default)
                    {
                        cv.UpdatedAt = now;
                    }
                    break;
                case EntityState.Added when entry.Entity is AiSuggestion suggestion:
                    if (suggestion.CreatedAt == default)
                    {
                        suggestion.CreatedAt = now;
                    }
                    break;
                case EntityState.Added when entry.Entity is AiTokenUsage usage:
                    if (usage.CreatedAt == default)
                    {
                        usage.CreatedAt = now;
                    }
                    break;
                case EntityState.Modified when entry.Entity is Cv modifiedCv:
                    modifiedCv.UpdatedAt = now;
                    break;
            }
        }
    }
}
