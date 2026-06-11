WITH seed_users(email, display_name, password_hash) AS (
    VALUES
        ('charlie@example.com', 'Charlie Consultant', 'AQAAAAIAAYagAAAAED91/miJKF1SrK26XrMwyZCQHujZZ+nBv+IYbNApmBuIJs5xwQM5/o2ojXfCgVh0cA=='),
        ('dana@example.com', 'Dana Designer', 'AQAAAAIAAYagAAAAED91/miJKF1SrK26XrMwyZCQHujZZ+nBv+IYbNApmBuIJs5xwQM5/o2ojXfCgVh0cA=='),
        ('erin@example.com', 'Erin Engineer', 'AQAAAAIAAYagAAAAED91/miJKF1SrK26XrMwyZCQHujZZ+nBv+IYbNApmBuIJs5xwQM5/o2ojXfCgVh0cA=='),
        ('frank@example.com', 'Frank Analyst', 'AQAAAAIAAYagAAAAED91/miJKF1SrK26XrMwyZCQHujZZ+nBv+IYbNApmBuIJs5xwQM5/o2ojXfCgVh0cA==')
)
INSERT INTO user_account (email, display_name, password_hash, created_at)
SELECT email, display_name, password_hash, CURRENT_TIMESTAMP
FROM seed_users
ON CONFLICT (email) DO NOTHING;

INSERT INTO user_role (user_id, role_id)
SELECT users.id, roles.id
FROM user_account users
JOIN role roles ON roles.name = 'USER'
WHERE users.email IN (
    'admin@example.com',
    'alice@example.com',
    'bob@example.com',
    'charlie@example.com',
    'dana@example.com',
    'erin@example.com',
    'frank@example.com'
)
ON CONFLICT (user_id, role_id) DO NOTHING;

INSERT INTO user_role (user_id, role_id)
SELECT users.id, roles.id
FROM user_account users
JOIN role roles ON roles.name = 'ADMIN'
WHERE users.email = 'admin@example.com'
ON CONFLICT (user_id, role_id) DO NOTHING;

WITH seed_cvs(email, title, content) AS (
    VALUES
        ('admin@example.com', 'Admin Platform Overview CV', $${
            "personalDetails": {
                "fullName": "Admin User",
                "email": "admin@example.com",
                "phone": "+372 5550 1001",
                "location": "Tallinn, Estonia"
            },
            "summary": "Platform administrator with experience coordinating CV review workflows and product operations.",
            "education": [
                {
                    "institution": "Tallinn University",
                    "degree": "Bachelor",
                    "field": "Business Administration",
                    "startYear": 2014,
                    "endYear": 2017
                }
            ],
            "workExperience": [
                {
                    "employer": "CV Manager",
                    "title": "Operations Lead",
                    "startDate": "2022-01",
                    "endDate": null,
                    "description": "Maintains demo data, reviews user access, and coordinates application rollout tasks."
                }
            ],
            "skills": [
                { "name": "Administration", "level": "Advanced" },
                { "name": "Process Design", "level": "Advanced" },
                { "name": "Stakeholder Support", "level": "Intermediate" }
            ],
            "languages": [
                { "name": "English", "proficiency": "Professional" },
                { "name": "Estonian", "proficiency": "Native" }
            ],
            "links": [
                { "label": "Portfolio", "url": "https://example.com/admin" }
            ]
        }$$::jsonb),
        ('admin@example.com', 'Admin Support CV', $${
            "personalDetails": {
                "fullName": "Admin User",
                "email": "admin@example.com",
                "phone": "+372 5550 1001",
                "location": "Tallinn, Estonia"
            },
            "summary": "Support-focused profile for helping teams adopt CV Manager and troubleshoot user journeys.",
            "education": [
                {
                    "institution": "Estonian Business School",
                    "degree": "Certificate",
                    "field": "Service Management",
                    "startYear": 2018,
                    "endYear": 2019
                }
            ],
            "workExperience": [
                {
                    "employer": "Net Group",
                    "title": "Application Support Specialist",
                    "startDate": "2020-05",
                    "endDate": "2021-12",
                    "description": "Supported internal tools, wrote help materials, and managed incoming service requests."
                }
            ],
            "skills": [
                { "name": "User Support", "level": "Advanced" },
                { "name": "Documentation", "level": "Intermediate" },
                { "name": "Incident Triage", "level": "Intermediate" }
            ],
            "languages": [
                { "name": "English", "proficiency": "Professional" },
                { "name": "Estonian", "proficiency": "Native" }
            ],
            "links": []
        }$$::jsonb),
        ('admin@example.com', 'Admin Reporting CV', $${
            "personalDetails": {
                "fullName": "Admin User",
                "email": "admin@example.com",
                "phone": "+372 5550 1001",
                "location": "Tallinn, Estonia"
            },
            "summary": "Reporting-oriented profile highlighting metrics, quality checks, and operational visibility.",
            "education": [
                {
                    "institution": "University of Tartu",
                    "degree": "Microdegree",
                    "field": "Data Analysis",
                    "startYear": 2021,
                    "endYear": 2021
                }
            ],
            "workExperience": [
                {
                    "employer": "CV Manager",
                    "title": "Reporting Coordinator",
                    "startDate": "2022-02",
                    "endDate": null,
                    "description": "Creates operational dashboards and monitors demo workflows for product teams."
                }
            ],
            "skills": [
                { "name": "Reporting", "level": "Advanced" },
                { "name": "SQL", "level": "Intermediate" },
                { "name": "Quality Review", "level": "Advanced" }
            ],
            "languages": [
                { "name": "English", "proficiency": "Professional" }
            ],
            "links": []
        }$$::jsonb),
        ('alice@example.com', 'Alice Frontend CV', $${
            "personalDetails": {
                "fullName": "Alice Student",
                "email": "alice@example.com",
                "phone": "+372 5550 2001",
                "location": "Tartu, Estonia"
            },
            "summary": "Frontend-focused student building accessible React interfaces and polished form flows.",
            "education": [
                {
                    "institution": "University of Tartu",
                    "degree": "Bachelor",
                    "field": "Computer Science",
                    "startYear": 2022,
                    "endYear": 2026
                }
            ],
            "workExperience": [
                {
                    "employer": "Summer School Project",
                    "title": "Frontend Developer",
                    "startDate": "2026-06",
                    "endDate": null,
                    "description": "Builds CV editing screens, reusable UI components, and client-side validation."
                }
            ],
            "skills": [
                { "name": "React", "level": "Intermediate" },
                { "name": "TypeScript", "level": "Intermediate" },
                { "name": "CSS", "level": "Intermediate" }
            ],
            "languages": [
                { "name": "English", "proficiency": "Professional" },
                { "name": "Estonian", "proficiency": "Native" }
            ],
            "links": [
                { "label": "GitHub", "url": "https://example.com/alice" }
            ]
        }$$::jsonb),
        ('alice@example.com', 'Alice UX Internship CV', $${
            "personalDetails": {
                "fullName": "Alice Student",
                "email": "alice@example.com",
                "phone": "+372 5550 2001",
                "location": "Tartu, Estonia"
            },
            "summary": "UX internship profile focused on research notes, user journeys, and clean interface writing.",
            "education": [
                {
                    "institution": "University of Tartu",
                    "degree": "Bachelor",
                    "field": "Computer Science",
                    "startYear": 2022,
                    "endYear": 2026
                }
            ],
            "workExperience": [
                {
                    "employer": "Student Design Lab",
                    "title": "UX Research Assistant",
                    "startDate": "2025-09",
                    "endDate": "2026-05",
                    "description": "Interviewed classmates, summarized usability issues, and helped prototype improvements."
                }
            ],
            "skills": [
                { "name": "User Research", "level": "Beginner" },
                { "name": "Figma", "level": "Intermediate" },
                { "name": "Writing", "level": "Intermediate" }
            ],
            "languages": [
                { "name": "English", "proficiency": "Professional" }
            ],
            "links": []
        }$$::jsonb),
        ('alice@example.com', 'Alice QA Assistant CV', $${
            "personalDetails": {
                "fullName": "Alice Student",
                "email": "alice@example.com",
                "phone": "+372 5550 2001",
                "location": "Tartu, Estonia"
            },
            "summary": "Quality assurance profile for testing web forms, reporting bugs, and improving release confidence.",
            "education": [
                {
                    "institution": "University of Tartu",
                    "degree": "Bachelor",
                    "field": "Computer Science",
                    "startYear": 2022,
                    "endYear": 2026
                }
            ],
            "workExperience": [
                {
                    "employer": "Course Project",
                    "title": "QA Assistant",
                    "startDate": "2025-02",
                    "endDate": "2025-06",
                    "description": "Prepared acceptance checks and verified fixes for a team-built web application."
                }
            ],
            "skills": [
                { "name": "Manual Testing", "level": "Intermediate" },
                { "name": "Bug Reports", "level": "Intermediate" },
                { "name": "Accessibility", "level": "Beginner" }
            ],
            "languages": [
                { "name": "English", "proficiency": "Professional" }
            ],
            "links": []
        }$$::jsonb),
        ('bob@example.com', 'Bob Backend CV', $${
            "personalDetails": {
                "fullName": "Bob Student",
                "email": "bob@example.com",
                "phone": "+372 5550 3001",
                "location": "Tallinn, Estonia"
            },
            "summary": "Backend-focused student interested in APIs, data models, and reliable service behavior.",
            "education": [
                {
                    "institution": "TalTech",
                    "degree": "Bachelor",
                    "field": "Software Engineering",
                    "startYear": 2021,
                    "endYear": 2025
                }
            ],
            "workExperience": [
                {
                    "employer": "Summer School Project",
                    "title": "Backend Developer",
                    "startDate": "2026-06",
                    "endDate": null,
                    "description": "Implements API endpoints, validation behavior, and database-backed CV features."
                }
            ],
            "skills": [
                { "name": "C#", "level": "Intermediate" },
                { "name": "ASP.NET Core", "level": "Intermediate" },
                { "name": "PostgreSQL", "level": "Beginner" }
            ],
            "languages": [
                { "name": "English", "proficiency": "Professional" },
                { "name": "Estonian", "proficiency": "Native" }
            ],
            "links": [
                { "label": "GitHub", "url": "https://example.com/bob" }
            ]
        }$$::jsonb),
        ('bob@example.com', 'Bob DevOps CV', $${
            "personalDetails": {
                "fullName": "Bob Student",
                "email": "bob@example.com",
                "phone": "+372 5550 3001",
                "location": "Tallinn, Estonia"
            },
            "summary": "DevOps profile focused on local environments, CI checks, and predictable deployment routines.",
            "education": [
                {
                    "institution": "TalTech",
                    "degree": "Bachelor",
                    "field": "Software Engineering",
                    "startYear": 2021,
                    "endYear": 2025
                }
            ],
            "workExperience": [
                {
                    "employer": "Student Infrastructure Club",
                    "title": "DevOps Volunteer",
                    "startDate": "2024-09",
                    "endDate": "2025-05",
                    "description": "Maintained Docker Compose setups and helped teams diagnose local build issues."
                }
            ],
            "skills": [
                { "name": "Docker", "level": "Intermediate" },
                { "name": "CI", "level": "Beginner" },
                { "name": "Linux", "level": "Intermediate" }
            ],
            "languages": [
                { "name": "English", "proficiency": "Professional" }
            ],
            "links": []
        }$$::jsonb),
        ('bob@example.com', 'Bob Data CV', $${
            "personalDetails": {
                "fullName": "Bob Student",
                "email": "bob@example.com",
                "phone": "+372 5550 3001",
                "location": "Tallinn, Estonia"
            },
            "summary": "Data-oriented profile for database design, reporting queries, and practical analytics tasks.",
            "education": [
                {
                    "institution": "TalTech",
                    "degree": "Bachelor",
                    "field": "Software Engineering",
                    "startYear": 2021,
                    "endYear": 2025
                }
            ],
            "workExperience": [
                {
                    "employer": "Course Analytics Project",
                    "title": "Data Assistant",
                    "startDate": "2025-01",
                    "endDate": "2025-04",
                    "description": "Modeled tables, wrote SQL queries, and summarized trends from sample datasets."
                }
            ],
            "skills": [
                { "name": "SQL", "level": "Intermediate" },
                { "name": "Data Modeling", "level": "Beginner" },
                { "name": "Excel", "level": "Intermediate" }
            ],
            "languages": [
                { "name": "English", "proficiency": "Professional" }
            ],
            "links": []
        }$$::jsonb),
        ('bob@example.com', 'Bob API Integration CV', $${
            "personalDetails": {
                "fullName": "Bob Student",
                "email": "bob@example.com",
                "phone": "+372 5550 3001",
                "location": "Tallinn, Estonia"
            },
            "summary": "Integration profile for REST APIs, authentication flows, and service-to-service troubleshooting.",
            "education": [
                {
                    "institution": "TalTech",
                    "degree": "Bachelor",
                    "field": "Software Engineering",
                    "startYear": 2021,
                    "endYear": 2025
                }
            ],
            "workExperience": [
                {
                    "employer": "Integration Workshop",
                    "title": "API Developer",
                    "startDate": "2025-10",
                    "endDate": "2025-12",
                    "description": "Connected mock services, handled request validation, and documented endpoint behavior."
                }
            ],
            "skills": [
                { "name": "REST APIs", "level": "Intermediate" },
                { "name": "Authentication", "level": "Beginner" },
                { "name": "Postman", "level": "Intermediate" }
            ],
            "languages": [
                { "name": "English", "proficiency": "Professional" }
            ],
            "links": []
        }$$::jsonb),
        ('charlie@example.com', 'Charlie Consulting CV', $${
            "personalDetails": {
                "fullName": "Charlie Consultant",
                "email": "charlie@example.com",
                "phone": "+372 5550 4001",
                "location": "Tallinn, Estonia"
            },
            "summary": "Consulting profile focused on discovery workshops, stakeholder interviews, and delivery planning.",
            "education": [
                {
                    "institution": "Tallinn University",
                    "degree": "Master",
                    "field": "Management",
                    "startYear": 2019,
                    "endYear": 2021
                }
            ],
            "workExperience": [
                {
                    "employer": "Northwind Advisory",
                    "title": "Junior Consultant",
                    "startDate": "2021-09",
                    "endDate": null,
                    "description": "Supports client workshops, prepares summaries, and tracks action items."
                }
            ],
            "skills": [
                { "name": "Facilitation", "level": "Intermediate" },
                { "name": "Analysis", "level": "Intermediate" },
                { "name": "Presentations", "level": "Advanced" }
            ],
            "languages": [
                { "name": "English", "proficiency": "Professional" },
                { "name": "Estonian", "proficiency": "Professional" }
            ],
            "links": [
                { "label": "LinkedIn", "url": "https://example.com/charlie" }
            ]
        }$$::jsonb),
        ('charlie@example.com', 'Charlie Product CV', $${
            "personalDetails": {
                "fullName": "Charlie Consultant",
                "email": "charlie@example.com",
                "phone": "+372 5550 4001",
                "location": "Tallinn, Estonia"
            },
            "summary": "Product profile for prioritizing requirements and helping teams turn customer needs into releases.",
            "education": [
                {
                    "institution": "Tallinn University",
                    "degree": "Master",
                    "field": "Management",
                    "startYear": 2019,
                    "endYear": 2021
                }
            ],
            "workExperience": [
                {
                    "employer": "Northwind Advisory",
                    "title": "Product Analyst",
                    "startDate": "2022-02",
                    "endDate": null,
                    "description": "Maintains backlogs, clarifies acceptance criteria, and supports sprint planning."
                }
            ],
            "skills": [
                { "name": "Backlog Management", "level": "Intermediate" },
                { "name": "User Stories", "level": "Advanced" },
                { "name": "Roadmapping", "level": "Beginner" }
            ],
            "languages": [
                { "name": "English", "proficiency": "Professional" }
            ],
            "links": []
        }$$::jsonb),
        ('charlie@example.com', 'Charlie Customer Success CV', $${
            "personalDetails": {
                "fullName": "Charlie Consultant",
                "email": "charlie@example.com",
                "phone": "+372 5550 4001",
                "location": "Tallinn, Estonia"
            },
            "summary": "Customer success profile focused on onboarding, training sessions, and adoption follow-up.",
            "education": [
                {
                    "institution": "Tallinn University",
                    "degree": "Master",
                    "field": "Management",
                    "startYear": 2019,
                    "endYear": 2021
                }
            ],
            "workExperience": [
                {
                    "employer": "Northwind Advisory",
                    "title": "Customer Success Associate",
                    "startDate": "2021-09",
                    "endDate": "2022-01",
                    "description": "Prepared onboarding material and helped clients adopt new digital workflows."
                }
            ],
            "skills": [
                { "name": "Onboarding", "level": "Intermediate" },
                { "name": "Training", "level": "Intermediate" },
                { "name": "Client Communication", "level": "Advanced" }
            ],
            "languages": [
                { "name": "English", "proficiency": "Professional" }
            ],
            "links": []
        }$$::jsonb),
        ('dana@example.com', 'Dana Product Design CV', $${
            "personalDetails": {
                "fullName": "Dana Designer",
                "email": "dana@example.com",
                "phone": "+372 5550 5001",
                "location": "Parnu, Estonia"
            },
            "summary": "Product designer creating practical interfaces, design systems, and usable prototypes.",
            "education": [
                {
                    "institution": "Estonian Academy of Arts",
                    "degree": "Bachelor",
                    "field": "Interaction Design",
                    "startYear": 2020,
                    "endYear": 2024
                }
            ],
            "workExperience": [
                {
                    "employer": "Studio North",
                    "title": "Junior Product Designer",
                    "startDate": "2024-08",
                    "endDate": null,
                    "description": "Designs flows, prepares prototypes, and collaborates with engineers on UI polish."
                }
            ],
            "skills": [
                { "name": "Product Design", "level": "Intermediate" },
                { "name": "Figma", "level": "Advanced" },
                { "name": "Design Systems", "level": "Intermediate" }
            ],
            "languages": [
                { "name": "English", "proficiency": "Professional" },
                { "name": "Estonian", "proficiency": "Native" }
            ],
            "links": [
                { "label": "Portfolio", "url": "https://example.com/dana" }
            ]
        }$$::jsonb),
        ('dana@example.com', 'Dana Service Design CV', $${
            "personalDetails": {
                "fullName": "Dana Designer",
                "email": "dana@example.com",
                "phone": "+372 5550 5001",
                "location": "Parnu, Estonia"
            },
            "summary": "Service design profile for mapping journeys, identifying pain points, and aligning support teams.",
            "education": [
                {
                    "institution": "Estonian Academy of Arts",
                    "degree": "Bachelor",
                    "field": "Interaction Design",
                    "startYear": 2020,
                    "endYear": 2024
                }
            ],
            "workExperience": [
                {
                    "employer": "Studio North",
                    "title": "Service Design Assistant",
                    "startDate": "2023-06",
                    "endDate": "2024-07",
                    "description": "Mapped customer journeys and summarized improvement opportunities for service teams."
                }
            ],
            "skills": [
                { "name": "Journey Mapping", "level": "Intermediate" },
                { "name": "Workshop Design", "level": "Intermediate" },
                { "name": "Research Synthesis", "level": "Intermediate" }
            ],
            "languages": [
                { "name": "English", "proficiency": "Professional" }
            ],
            "links": []
        }$$::jsonb),
        ('dana@example.com', 'Dana Visual Design CV', $${
            "personalDetails": {
                "fullName": "Dana Designer",
                "email": "dana@example.com",
                "phone": "+372 5550 5001",
                "location": "Parnu, Estonia"
            },
            "summary": "Visual design profile focused on layout, typography, and production-ready UI assets.",
            "education": [
                {
                    "institution": "Estonian Academy of Arts",
                    "degree": "Bachelor",
                    "field": "Interaction Design",
                    "startYear": 2020,
                    "endYear": 2024
                }
            ],
            "workExperience": [
                {
                    "employer": "Freelance",
                    "title": "Visual Designer",
                    "startDate": "2022-01",
                    "endDate": "2023-05",
                    "description": "Created landing pages, presentation layouts, and brand assets for small clients."
                }
            ],
            "skills": [
                { "name": "Typography", "level": "Intermediate" },
                { "name": "Illustration", "level": "Beginner" },
                { "name": "UI Layout", "level": "Advanced" }
            ],
            "languages": [
                { "name": "English", "proficiency": "Professional" }
            ],
            "links": []
        }$$::jsonb),
        ('dana@example.com', 'Dana Accessibility CV', $${
            "personalDetails": {
                "fullName": "Dana Designer",
                "email": "dana@example.com",
                "phone": "+372 5550 5001",
                "location": "Parnu, Estonia"
            },
            "summary": "Accessibility-focused design profile for clearer forms, keyboard-friendly flows, and readable UI states.",
            "education": [
                {
                    "institution": "Estonian Academy of Arts",
                    "degree": "Bachelor",
                    "field": "Interaction Design",
                    "startYear": 2020,
                    "endYear": 2024
                }
            ],
            "workExperience": [
                {
                    "employer": "Studio North",
                    "title": "Accessibility Reviewer",
                    "startDate": "2024-08",
                    "endDate": null,
                    "description": "Reviews prototypes and implemented screens for common accessibility issues."
                }
            ],
            "skills": [
                { "name": "Accessibility Review", "level": "Intermediate" },
                { "name": "Forms", "level": "Advanced" },
                { "name": "Design QA", "level": "Intermediate" }
            ],
            "languages": [
                { "name": "English", "proficiency": "Professional" }
            ],
            "links": []
        }$$::jsonb),
        ('erin@example.com', 'Erin Full Stack CV', $${
            "personalDetails": {
                "fullName": "Erin Engineer",
                "email": "erin@example.com",
                "phone": "+372 5550 6001",
                "location": "Tartu, Estonia"
            },
            "summary": "Full stack engineer comfortable moving between API design, frontend implementation, and database changes.",
            "education": [
                {
                    "institution": "University of Tartu",
                    "degree": "Master",
                    "field": "Software Engineering",
                    "startYear": 2023,
                    "endYear": 2025
                }
            ],
            "workExperience": [
                {
                    "employer": "Baltic Apps",
                    "title": "Software Engineer",
                    "startDate": "2024-01",
                    "endDate": null,
                    "description": "Builds web applications with .NET APIs, React frontends, and PostgreSQL databases."
                }
            ],
            "skills": [
                { "name": "C#", "level": "Advanced" },
                { "name": "React", "level": "Intermediate" },
                { "name": "PostgreSQL", "level": "Intermediate" }
            ],
            "languages": [
                { "name": "English", "proficiency": "Professional" },
                { "name": "Estonian", "proficiency": "Intermediate" }
            ],
            "links": [
                { "label": "GitHub", "url": "https://example.com/erin" }
            ]
        }$$::jsonb),
        ('erin@example.com', 'Erin Backend Architecture CV', $${
            "personalDetails": {
                "fullName": "Erin Engineer",
                "email": "erin@example.com",
                "phone": "+372 5550 6001",
                "location": "Tartu, Estonia"
            },
            "summary": "Backend architecture profile focused on clean service boundaries, migrations, and testable domain behavior.",
            "education": [
                {
                    "institution": "University of Tartu",
                    "degree": "Master",
                    "field": "Software Engineering",
                    "startYear": 2023,
                    "endYear": 2025
                }
            ],
            "workExperience": [
                {
                    "employer": "Baltic Apps",
                    "title": "Backend Engineer",
                    "startDate": "2024-01",
                    "endDate": null,
                    "description": "Implements service logic, database migrations, and API contracts for internal products."
                }
            ],
            "skills": [
                { "name": "Architecture", "level": "Intermediate" },
                { "name": "Entity Framework", "level": "Intermediate" },
                { "name": "Testing", "level": "Intermediate" }
            ],
            "languages": [
                { "name": "English", "proficiency": "Professional" }
            ],
            "links": []
        }$$::jsonb),
        ('erin@example.com', 'Erin Frontend Platform CV', $${
            "personalDetails": {
                "fullName": "Erin Engineer",
                "email": "erin@example.com",
                "phone": "+372 5550 6001",
                "location": "Tartu, Estonia"
            },
            "summary": "Frontend platform profile for shared components, route structure, and stable API client patterns.",
            "education": [
                {
                    "institution": "University of Tartu",
                    "degree": "Master",
                    "field": "Software Engineering",
                    "startYear": 2023,
                    "endYear": 2025
                }
            ],
            "workExperience": [
                {
                    "employer": "Baltic Apps",
                    "title": "Frontend Platform Engineer",
                    "startDate": "2024-05",
                    "endDate": null,
                    "description": "Maintains shared React components and supports teams with frontend patterns."
                }
            ],
            "skills": [
                { "name": "React", "level": "Advanced" },
                { "name": "TypeScript", "level": "Advanced" },
                { "name": "API Clients", "level": "Intermediate" }
            ],
            "languages": [
                { "name": "English", "proficiency": "Professional" }
            ],
            "links": []
        }$$::jsonb),
        ('erin@example.com', 'Erin Testing CV', $${
            "personalDetails": {
                "fullName": "Erin Engineer",
                "email": "erin@example.com",
                "phone": "+372 5550 6001",
                "location": "Tartu, Estonia"
            },
            "summary": "Testing profile for unit tests, integration checks, and practical acceptance criteria.",
            "education": [
                {
                    "institution": "University of Tartu",
                    "degree": "Master",
                    "field": "Software Engineering",
                    "startYear": 2023,
                    "endYear": 2025
                }
            ],
            "workExperience": [
                {
                    "employer": "Baltic Apps",
                    "title": "Quality-minded Engineer",
                    "startDate": "2024-01",
                    "endDate": null,
                    "description": "Adds focused tests around business behavior and verifies fixes before release."
                }
            ],
            "skills": [
                { "name": "xUnit", "level": "Intermediate" },
                { "name": "Test Design", "level": "Intermediate" },
                { "name": "Debugging", "level": "Advanced" }
            ],
            "languages": [
                { "name": "English", "proficiency": "Professional" }
            ],
            "links": []
        }$$::jsonb),
        ('erin@example.com', 'Erin Technical Lead CV', $${
            "personalDetails": {
                "fullName": "Erin Engineer",
                "email": "erin@example.com",
                "phone": "+372 5550 6001",
                "location": "Tartu, Estonia"
            },
            "summary": "Technical lead profile focused on mentoring, code review, and pragmatic delivery choices.",
            "education": [
                {
                    "institution": "University of Tartu",
                    "degree": "Master",
                    "field": "Software Engineering",
                    "startYear": 2023,
                    "endYear": 2025
                }
            ],
            "workExperience": [
                {
                    "employer": "Baltic Apps",
                    "title": "Acting Technical Lead",
                    "startDate": "2025-03",
                    "endDate": null,
                    "description": "Guides implementation decisions, reviews pull requests, and supports junior developers."
                }
            ],
            "skills": [
                { "name": "Mentoring", "level": "Intermediate" },
                { "name": "Code Review", "level": "Advanced" },
                { "name": "Planning", "level": "Intermediate" }
            ],
            "languages": [
                { "name": "English", "proficiency": "Professional" }
            ],
            "links": []
        }$$::jsonb),
        ('frank@example.com', 'Frank Business Analysis CV', $${
            "personalDetails": {
                "fullName": "Frank Analyst",
                "email": "frank@example.com",
                "phone": "+372 5550 7001",
                "location": "Viljandi, Estonia"
            },
            "summary": "Business analyst focused on requirements, process mapping, and clear communication between teams.",
            "education": [
                {
                    "institution": "Tallinn University of Technology",
                    "degree": "Bachelor",
                    "field": "Business IT",
                    "startYear": 2018,
                    "endYear": 2022
                }
            ],
            "workExperience": [
                {
                    "employer": "ProcessWorks",
                    "title": "Business Analyst",
                    "startDate": "2022-09",
                    "endDate": null,
                    "description": "Documents requirements, maps workflows, and supports delivery teams during implementation."
                }
            ],
            "skills": [
                { "name": "Requirements", "level": "Advanced" },
                { "name": "Process Mapping", "level": "Intermediate" },
                { "name": "Communication", "level": "Advanced" }
            ],
            "languages": [
                { "name": "English", "proficiency": "Professional" },
                { "name": "Estonian", "proficiency": "Native" }
            ],
            "links": [
                { "label": "Profile", "url": "https://example.com/frank" }
            ]
        }$$::jsonb),
        ('frank@example.com', 'Frank Reporting CV', $${
            "personalDetails": {
                "fullName": "Frank Analyst",
                "email": "frank@example.com",
                "phone": "+372 5550 7001",
                "location": "Viljandi, Estonia"
            },
            "summary": "Reporting analyst profile for dashboards, recurring metrics, and practical data storytelling.",
            "education": [
                {
                    "institution": "Tallinn University of Technology",
                    "degree": "Bachelor",
                    "field": "Business IT",
                    "startYear": 2018,
                    "endYear": 2022
                }
            ],
            "workExperience": [
                {
                    "employer": "ProcessWorks",
                    "title": "Reporting Analyst",
                    "startDate": "2023-04",
                    "endDate": null,
                    "description": "Builds recurring reports and explains metric changes to project stakeholders."
                }
            ],
            "skills": [
                { "name": "Dashboards", "level": "Intermediate" },
                { "name": "SQL", "level": "Intermediate" },
                { "name": "Data Storytelling", "level": "Intermediate" }
            ],
            "languages": [
                { "name": "English", "proficiency": "Professional" }
            ],
            "links": []
        }$$::jsonb),
        ('frank@example.com', 'Frank Scrum Support CV', $${
            "personalDetails": {
                "fullName": "Frank Analyst",
                "email": "frank@example.com",
                "phone": "+372 5550 7001",
                "location": "Viljandi, Estonia"
            },
            "summary": "Scrum support profile focused on team coordination, meeting notes, and delivery visibility.",
            "education": [
                {
                    "institution": "Tallinn University of Technology",
                    "degree": "Bachelor",
                    "field": "Business IT",
                    "startYear": 2018,
                    "endYear": 2022
                }
            ],
            "workExperience": [
                {
                    "employer": "ProcessWorks",
                    "title": "Delivery Coordinator",
                    "startDate": "2022-09",
                    "endDate": "2023-03",
                    "description": "Prepared sprint notes, tracked blockers, and helped teams keep delivery plans current."
                }
            ],
            "skills": [
                { "name": "Scrum", "level": "Intermediate" },
                { "name": "Meeting Notes", "level": "Advanced" },
                { "name": "Coordination", "level": "Advanced" }
            ],
            "languages": [
                { "name": "English", "proficiency": "Professional" }
            ],
            "links": []
        }$$::jsonb)
)
INSERT INTO cv (owner_user_id, title, uploaded_html_file_path, content, created_at, updated_at)
SELECT users.id, seed_cvs.title, NULL, seed_cvs.content, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM seed_cvs
JOIN user_account users ON users.email = seed_cvs.email
WHERE NOT EXISTS (
    SELECT 1
    FROM cv existing
    WHERE existing.owner_user_id = users.id
      AND existing.title = seed_cvs.title
);

SELECT setval(pg_get_serial_sequence('user_account', 'id'), (SELECT MAX(id) FROM user_account));
SELECT setval(pg_get_serial_sequence('cv', 'id'), (SELECT MAX(id) FROM cv));
