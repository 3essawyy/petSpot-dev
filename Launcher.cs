using System;
using System.Diagnostics;
using System.IO;
using System.Threading;
using System.Collections.Generic;
using System.Text;
using System.Text.RegularExpressions;

class Program {

    struct TestSuiteInfo {
        public string Key;
        public string Name;
        public string TargetPattern;
    }

    struct SuiteResult {
        public bool Passed;
        public int PassedCount;
        public int TotalCount;

        public string GetStatusText() {
            if (TotalCount > 0) {
                return string.Format("{0}/{1} {2}", PassedCount, TotalCount, Passed ? "PASSED ✔" : "FAILED ✘");
            }
            return Passed ? "PASSED ✔" : "FAILED ✘";
        }
    }

    struct CommandResult {
        public int ExitCode;
        public string Output;
    }

    static List<TestSuiteInfo> GetUnitSuites() {
        return new List<TestSuiteInfo> {
            new TestSuiteInfo { Key = "auth",        Name = "Unit: Auth Module",        TargetPattern = "src/auth" },
            new TestSuiteInfo { Key = "pets",        Name = "Unit: Pet Profiles Module", TargetPattern = "src/pets" },
            new TestSuiteInfo { Key = "social",      Name = "Unit: Social Feed Module",  TargetPattern = "src/social" },
            new TestSuiteInfo { Key = "matchmaking", Name = "Unit: Matchmaking Module", TargetPattern = "src/matchmaking" },
            new TestSuiteInfo { Key = "messages",    Name = "Unit: Messaging Module",   TargetPattern = "src/messaging" },
            new TestSuiteInfo { Key = "users",       Name = "Unit: Users Module",       TargetPattern = "src/users" },
            new TestSuiteInfo { Key = "common",      Name = "Unit: Guards & Common",    TargetPattern = "src/common" }
        };
    }

    static List<TestSuiteInfo> GetIntegSuites() {
        return new List<TestSuiteInfo> {
            new TestSuiteInfo { Key = "auth",        Name = "Integ: Auth Module",        TargetPattern = "tests/integration/auth.integration.spec.ts" },
            new TestSuiteInfo { Key = "pets",        Name = "Integ: Pet Profiles Module", TargetPattern = "tests/integration/pets.integration.spec.ts" },
            new TestSuiteInfo { Key = "social",      Name = "Integ: Social Feed Module",  TargetPattern = "tests/integration/social.integration.spec.ts" },
            new TestSuiteInfo { Key = "matchmaking", Name = "Integ: Matchmaking Module", TargetPattern = "tests/integration/matchmaking.integration.spec.ts" },
            new TestSuiteInfo { Key = "messages",    Name = "Integ: Messaging Module",   TargetPattern = "tests/integration/messaging.integration.spec.ts" },
            new TestSuiteInfo { Key = "users",       Name = "Integ: Users Module",       TargetPattern = "tests/integration/users.integration.spec.ts" }
        };
    }

    static List<TestSuiteInfo> GetE2eSuites() {
        return new List<TestSuiteInfo> {
            new TestSuiteInfo { Key = "auth",        Name = "E2E: Auth Module",        TargetPattern = "e2e/auth.e2e.spec.ts" },
            new TestSuiteInfo { Key = "pets",        Name = "E2E: Pet Profiles Module", TargetPattern = "e2e/pets.e2e.spec.ts" },
            new TestSuiteInfo { Key = "social",      Name = "E2E: Social Feed Module",  TargetPattern = "e2e/social.e2e.spec.ts" },
            new TestSuiteInfo { Key = "matchmaking", Name = "E2E: Matchmaking Module", TargetPattern = "e2e/matchmaking.e2e.spec.ts" },
            new TestSuiteInfo { Key = "messages",    Name = "E2E: Messaging Module",   TargetPattern = "e2e/messages.e2e.spec.ts" }
        };
    }

    // ─── HELPERS ─────────────────────────────────────────────────────────────────

    static void CloseDevWindows() {
        try {
            Process p1 = Process.Start(new ProcessStartInfo {
                FileName = "cmd.exe",
                Arguments = "/c taskkill /FI \"WINDOWTITLE eq PetSpot-Backend*\" /F /T >NUL 2>&1",
                CreateNoWindow = true,
                UseShellExecute = false
            });
            if (p1 != null) p1.WaitForExit();

            Process p2 = Process.Start(new ProcessStartInfo {
                FileName = "cmd.exe",
                Arguments = "/c taskkill /FI \"WINDOWTITLE eq PetSpot-Frontend*\" /F /T >NUL 2>&1",
                CreateNoWindow = true,
                UseShellExecute = false
            });
            if (p2 != null) p2.WaitForExit();
        } catch { }
    }

    static void KillProcessOnPort(int port) {
        Console.WriteLine(string.Format("Clearing any zombie processes on port {0}...", port));
        CloseDevWindows();
        try {
            Process p = Process.Start(new ProcessStartInfo {
                FileName = "powershell.exe",
                Arguments = string.Format(
                    "-Command \"Get-NetTCPConnection -LocalPort {0} -ErrorAction SilentlyContinue | ForEach-Object {{ $pid_in_use = $_.OwningProcess; if ($pid_in_use -and $pid_in_use -ne 0 -and $pid_in_use -ne 4) {{ Stop-Process -Id $pid_in_use -Force -ErrorAction SilentlyContinue }} }}\"",
                    port),
                CreateNoWindow = true,
                UseShellExecute = false
            });
            if (p != null) p.WaitForExit();
        } catch { }
    }

    // Runs a command synchronously, streams output to console, returns exit code & output.
    static CommandResult RunCommand(string workingDir, string exe, string args, Dictionary<string, string> extraEnv = null) {
        StringBuilder sb = new StringBuilder();
        ProcessStartInfo info = new ProcessStartInfo {
            FileName = exe,
            Arguments = args,
            WorkingDirectory = workingDir,
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true
        };
        if (extraEnv != null) {
            foreach (var kv in extraEnv) {
                info.EnvironmentVariables[kv.Key] = kv.Value;
            }
        }
        Process proc = Process.Start(info);
        proc.OutputDataReceived += (s, e) => {
            if (e.Data != null) {
                Console.WriteLine(e.Data);
                lock(sb) { sb.AppendLine(e.Data); }
            }
        };
        proc.ErrorDataReceived += (s, e) => {
            if (e.Data != null) {
                Console.WriteLine(e.Data);
                lock(sb) { sb.AppendLine(e.Data); }
            }
        };
        proc.BeginOutputReadLine();
        proc.BeginErrorReadLine();
        proc.WaitForExit();
        return new CommandResult { ExitCode = proc.ExitCode, Output = sb.ToString() };
    }

    // Shared local Docker env vars (override the cloud .env values).
    static Dictionary<string, string> LocalEnv() {
        return new Dictionary<string, string> {
            { "DATABASE_URL",          "postgresql://petspot:petspot_dev@localhost:54321/petspot" },
            { "DATABASE_SSL",          "false" },
            { "REDIS_URL",             "redis://localhost:6379" },
            { "AWS_REGION",            "us-east-1" },
            { "AWS_ACCESS_KEY_ID",     "minioadmin" },
            { "AWS_SECRET_ACCESS_KEY", "minioadmin" },
            { "AWS_ENDPOINT",          "http://localhost:9000" },
            { "AWS_FORCE_PATH_STYLE",  "true" },
            { "S3_BUCKET_NAME",        "petspot-media" },
            { "E2E_MASTER_TOKEN",      "e2e_master_bypass_token_123456" }
        };
    }

    static SuiteResult ParseJestOutput(string output, bool exitCodeZero) {
        var match = Regex.Match(
            output,
            @"Tests:\s+(?:(\d+)\s+failed,\s+)?(?:(\d+)\s+skipped,\s+)?(\d+)\s+passed,\s+(\d+)\s+total"
        );
        if (match.Success) {
            int failed  = match.Groups[1].Success ? int.Parse(match.Groups[1].Value) : 0;
            int passed  = int.Parse(match.Groups[3].Value);
            int total   = int.Parse(match.Groups[4].Value);
            return new SuiteResult {
                Passed = (exitCodeZero && failed == 0),
                PassedCount = passed,
                TotalCount = total
            };
        }
        return new SuiteResult { Passed = exitCodeZero, PassedCount = 0, TotalCount = 0 };
    }

    static SuiteResult ParsePlaywrightOutput(string output, bool exitCodeZero) {
        int passed = 0;
        int failed = 0;
        int skipped = 0;

        var passedMatch = Regex.Match(output, @"(\d+)\s+passed");
        if (passedMatch.Success) int.TryParse(passedMatch.Groups[1].Value, out passed);

        var failedMatch = Regex.Match(output, @"(\d+)\s+failed");
        if (failedMatch.Success) int.TryParse(failedMatch.Groups[1].Value, out failed);

        var skippedMatch = Regex.Match(output, @"(\d+)\s+skipped");
        if (skippedMatch.Success) int.TryParse(skippedMatch.Groups[1].Value, out skipped);

        int total = passed + failed + skipped;
        if (total > 0) {
            return new SuiteResult {
                Passed = (exitCodeZero && failed == 0),
                PassedCount = passed,
                TotalCount = total
            };
        }

        return new SuiteResult { Passed = exitCodeZero, PassedCount = 0, TotalCount = 0 };
    }

    static void PrintResult(string label, SuiteResult res) {
        Console.ForegroundColor = res.Passed ? ConsoleColor.Green : ConsoleColor.Red;
        Console.WriteLine(string.Format("  {0}: {1}", label, res.GetStatusText()));
        Console.ResetColor();
    }

    static void PrintSummaryRow(string label, SuiteResult? res) {
        Console.ForegroundColor = ConsoleColor.Cyan;
        Console.Write(string.Format("║  {0,-28} ", label));
        if (!res.HasValue) {
            Console.ForegroundColor = ConsoleColor.Yellow;
            Console.WriteLine(string.Format("{0,-17}║", "SKIPPED ↷"));
        } else {
            Console.ForegroundColor = res.Value.Passed ? ConsoleColor.Green : ConsoleColor.Red;
            Console.WriteLine(string.Format("{0,-17}║", res.Value.GetStatusText()));
        }
        Console.ResetColor();
    }

    // ─── DEV MODE ────────────────────────────────────────────────────────────────

    static void RunDevMode(string backendDir, string frontendDir, bool useDocker) {
        KillProcessOnPort(3001);
        KillProcessOnPort(3000);

        // 1. Start Docker if enabled
        if (useDocker && Directory.Exists(backendDir)) {
            Console.WriteLine("Starting Docker containers (PostgreSQL, Redis, MinIO)...");
            try {
                Process p = Process.Start(new ProcessStartInfo {
                    FileName = "cmd.exe",
                    Arguments = "/c docker-compose up -d",
                    WorkingDirectory = backendDir
                });
                if (p != null) p.WaitForExit();
            } catch {
                Console.WriteLine("[Cloud Mode] Docker command failed. Falling back to .env configuration.");
                useDocker = false;
            }
        } else {
            Console.ForegroundColor = ConsoleColor.Cyan;
            Console.WriteLine("[Cloud / No-Docker Mode] Using .env configuration (Cloud PostgreSQL / Redis / S3)...");
            Console.ResetColor();
        }

        // 2. Run migrations on dev DB
        if (Directory.Exists(backendDir)) {
            Console.WriteLine("Running database migrations on dev database...");
            var envVars = useDocker ? LocalEnv() : null;
            var res = RunCommand(backendDir, "cmd.exe", "/c npm run migration:run", envVars);
            if (res.ExitCode != 0) {
                Console.ForegroundColor = ConsoleColor.Yellow;
                Console.WriteLine("Warning: Migrations completed with warnings or DB was already up to date.");
                Console.ResetColor();
            }

            // 3. Start Backend in a new labelled window
            Console.WriteLine("Starting NestJS Backend in a new window...");
            ProcessStartInfo beInfo = new ProcessStartInfo {
                FileName = "cmd.exe",
                Arguments = "/c start cmd.exe /k \"title PetSpot-Backend && npm run dev\"",
                WorkingDirectory = backendDir,
                UseShellExecute = false,
                CreateNoWindow = true
            };
            if (useDocker) {
                foreach (var kv in LocalEnv()) beInfo.EnvironmentVariables[kv.Key] = kv.Value;
            }
            Process.Start(beInfo);
        }

        // 4. Start Frontend in a new labelled window
        if (Directory.Exists(frontendDir)) {
            Console.WriteLine("Starting Next.js Frontend in a new window...");
            Process.Start(new ProcessStartInfo {
                FileName = "cmd.exe",
                Arguments = "/c title PetSpot-Frontend && npm run dev",
                WorkingDirectory = frontendDir
            });
        }

        // 5. Open browser
        Console.WriteLine("Waiting 5 seconds for servers to start...");
        Thread.Sleep(5000);
        Console.WriteLine("Opening PetSpot in browser...");
        try {
            Process.Start(new ProcessStartInfo {
                FileName = "chrome.exe",
                Arguments = "--new-window http://localhost:3000",
                UseShellExecute = true
            });
        } catch {
            Process.Start(new ProcessStartInfo { FileName = "http://localhost:3000", UseShellExecute = true });
        }

        Console.ForegroundColor = ConsoleColor.Green;
        Console.WriteLine("\n==================================================");
        Console.WriteLine("All services are running!");
        Console.WriteLine("Keep this window open while you work.");
        Console.WriteLine("Press ENTER to gracefully shut everything down.");
        Console.WriteLine("==================================================\n");
        Console.ResetColor();

        Console.ReadLine();

        // 6. Shutdown
        Console.WriteLine("Shutting down...");
        KillProcessOnPort(3001);
        KillProcessOnPort(3000);

        if (Directory.Exists(backendDir)) {
            Console.WriteLine("Stopping Docker containers...");
            Process.Start(new ProcessStartInfo {
                FileName = "cmd.exe",
                Arguments = "/c docker-compose stop",
                WorkingDirectory = backendDir
            }).WaitForExit();
        }

        Console.WriteLine("All services stopped. Goodbye!");
        Thread.Sleep(1000);
        Environment.Exit(0);
    }

    // ─── TEST MODE ───────────────────────────────────────────────────────────────

    static void RunTestMode(string backendDir, string frontendDir, string testDir, bool runUnit, bool runIntegration, bool runE2e, string targetSpec = "") {
        Console.ForegroundColor = ConsoleColor.Cyan;
        Console.WriteLine("\n╔═══════════════════════════════════════════════════╗");
        Console.WriteLine("║        PetSpot — LOCAL QA TEST SUITE              ║");
        Console.WriteLine("║  All tests run against local Docker services       ║");
        Console.WriteLine("╚═══════════════════════════════════════════════════╝\n");
        Console.ResetColor();

        KillProcessOnPort(3001);
        KillProcessOnPort(3000);

        Dictionary<string, SuiteResult?> unitResults  = new Dictionary<string, SuiteResult?>();
        Dictionary<string, SuiteResult?> integResults = new Dictionary<string, SuiteResult?>();
        Dictionary<string, SuiteResult?> e2eResults   = new Dictionary<string, SuiteResult?>();

        foreach (var s in GetUnitSuites())  unitResults[s.Key]  = null;
        foreach (var s in GetIntegSuites()) integResults[s.Key] = null;
        foreach (var s in GetE2eSuites())   e2eResults[s.Key]   = null;

        // ── [1/5] Start Docker ──────────────────────────────────────────────────
        Console.ForegroundColor = ConsoleColor.Yellow;
        Console.WriteLine("[1/5] Starting Docker containers...");
        Console.ResetColor();
        var dockerRes = RunCommand(backendDir, "cmd.exe", "/c docker-compose up -d");
        if (dockerRes.ExitCode != 0) {
            Console.ForegroundColor = ConsoleColor.Red;
            Console.WriteLine("FATAL: Docker failed to start. Is Docker Desktop running?");
            Console.ResetColor();
            Console.ReadLine();
            return;
        }
        Console.WriteLine("  Waiting for Postgres to accept connections on port 54321...");
        bool pgReady = false;
        for (int i = 0; i < 30; i++) {
            try {
                using (var tcpClient = new System.Net.Sockets.TcpClient()) {
                    var result = tcpClient.BeginConnect("127.0.0.1", 54321, null, null);
                    var success = result.AsyncWaitHandle.WaitOne(TimeSpan.FromSeconds(1));
                    if (success) {
                        tcpClient.EndConnect(result);
                        pgReady = true;
                        break;
                    }
                }
            } catch { }
            Console.Write(".");
            Thread.Sleep(1000);
        }
        Console.WriteLine(pgReady ? " Postgres ready!" : " WARNING: Postgres timed out.");

        // ── [2/5] Migrate and seed petspot_test DB ──────────────────────────────
        Console.ForegroundColor = ConsoleColor.Yellow;
        Console.WriteLine("\n[2/5] Ensuring petspot_test database exists & running migrations...");
        Console.ResetColor();
        RunCommand(backendDir, "cmd.exe", "/c docker-compose exec -T postgres psql -U petspot -d petspot -c \"CREATE DATABASE petspot_test;\" >NUL 2>&1");

        var testDbEnv = new Dictionary<string, string>(LocalEnv());
        testDbEnv["DATABASE_URL"] = "postgresql://petspot:petspot_dev@localhost:54321/petspot_test";
        var migRes = RunCommand(backendDir, "cmd.exe", "/c npm run migration:run", testDbEnv);
        if (migRes.ExitCode != 0) {
            Console.ForegroundColor = ConsoleColor.Red;
            Console.WriteLine("WARNING: petspot_test migrations may have failed. Continuing anyway...");
            Console.ResetColor();
        }

        Console.ForegroundColor = ConsoleColor.Yellow;
        Console.WriteLine("Seeding petspot_test database...");
        Console.ResetColor();
        var seedRes = RunCommand(backendDir, "cmd.exe", "/c npm run seed", testDbEnv);
        if (seedRes.ExitCode != 0) {
            Console.ForegroundColor = ConsoleColor.Red;
            Console.WriteLine("WARNING: Seeding petspot_test failed!");
            Console.ResetColor();
        }

        // ── [3/5] Unit Tests ────────────────────────────────────────────────────
        if (runUnit) {
            Console.ForegroundColor = ConsoleColor.Yellow;
            Console.WriteLine("\n[3/5] Running unit tests divided by module (Jest)...");
            Console.ResetColor();

            foreach (var suite in GetUnitSuites()) {
                Console.ForegroundColor = ConsoleColor.Yellow;
                Console.WriteLine(string.Format("\nRunning Unit Suite: {0} ({1})...", suite.Name, suite.TargetPattern));
                Console.ResetColor();
                var cmdRes = RunCommand(backendDir, "cmd.exe", string.Format("/c npm test -- {0} --forceExit", suite.TargetPattern));
                var parsed = ParseJestOutput(cmdRes.Output, cmdRes.ExitCode == 0);
                unitResults[suite.Key] = parsed;
                PrintResult(suite.Name, parsed);
            }
        } else {
            Console.ForegroundColor = ConsoleColor.DarkGray;
            Console.WriteLine("\n[3/5] Skipping unit tests...");
            Console.ResetColor();
        }

        // ── [4/5] Integration Tests ─────────────────────────────────────────────
        if (runIntegration) {
            Console.ForegroundColor = ConsoleColor.Yellow;
            Console.WriteLine("\n[4/5] Running integration tests divided by module (Supertest + petspot_test DB)...");
            Console.ResetColor();

            foreach (var suite in GetIntegSuites()) {
                Console.ForegroundColor = ConsoleColor.Yellow;
                Console.WriteLine(string.Format("\nRunning Integration Suite: {0} ({1})...", suite.Name, suite.TargetPattern));
                Console.ResetColor();
                var cmdRes = RunCommand(backendDir, "cmd.exe", string.Format("/c npm run test:e2e -- {0}", suite.TargetPattern), testDbEnv);
                var parsed = ParseJestOutput(cmdRes.Output, cmdRes.ExitCode == 0);
                integResults[suite.Key] = parsed;
                PrintResult(suite.Name, parsed);
            }
        } else {
            Console.ForegroundColor = ConsoleColor.DarkGray;
            Console.WriteLine("\n[4/5] Skipping integration tests...");
            Console.ResetColor();
        }

        // ── [5/5] Playwright E2E Tests ──────────────────────────────────────────
        if (runE2e) {
            if (runIntegration) {
                Console.ForegroundColor = ConsoleColor.Yellow;
                Console.WriteLine("Re-seeding petspot_test database for Playwright E2E...");
                Console.ResetColor();
                RunCommand(backendDir, "cmd.exe", "/c npm run seed", testDbEnv);
            }

            Console.ForegroundColor = ConsoleColor.Yellow;
            Console.WriteLine("\n[5/5] Running Playwright E2E tests (starting dev servers)...");
            Console.ResetColor();

            string baseDir = AppDomain.CurrentDomain.BaseDirectory;
            string logsDir = Path.Combine(baseDir, "logs");
            try {
                if (!Directory.Exists(logsDir)) {
                    Directory.CreateDirectory(logsDir);
                }
            } catch { }

            string beLog = Path.Combine(logsDir, "backend_dev.log");
            string feLog = Path.Combine(logsDir, "frontend_dev.log");

            // Clean old logs
            try { if (File.Exists(beLog)) File.Delete(beLog); } catch { }
            try { if (File.Exists(feLog)) File.Delete(feLog); } catch { }

            Console.WriteLine("  Starting backend on :3001 (using precompiled build)...");
            ProcessStartInfo beInfo = new ProcessStartInfo {
                FileName = "cmd.exe",
                Arguments = string.Format("/c node dist/src/main > \"{0}\" 2>&1", beLog),
                WorkingDirectory = backendDir,
                UseShellExecute = false,
                CreateNoWindow = true
            };
            var e2eEnv = new Dictionary<string, string>(LocalEnv());
            e2eEnv["DATABASE_URL"] = "postgresql://petspot:petspot_dev@localhost:54321/petspot_test";
            foreach (var kv in e2eEnv) beInfo.EnvironmentVariables[kv.Key] = kv.Value;
            Process backendProc = Process.Start(beInfo);

            Console.WriteLine("  Starting frontend on :3000...");
            Process frontendProc = Process.Start(new ProcessStartInfo {
                FileName = "cmd.exe",
                Arguments = string.Format("/c npm run dev > \"{0}\" 2>&1", feLog),
                WorkingDirectory = frontendDir,
                UseShellExecute = false,
                CreateNoWindow = true
            });

            Console.WriteLine("  Waiting for NestJS backend to be ready...");
            bool backendReady = false;
            for (int i = 0; i < 60; i++) {
                try {
                    var req = System.Net.WebRequest.Create("http://127.0.0.1:3001/api/v1/auth/e2e-login");
                    req.Timeout = 2000;
                    req.Method = "POST";
                    using (var resp = req.GetResponse()) { }
                    backendReady = true;
                    break;
                } catch (System.Net.WebException ex) {
                    if (ex.Response != null) {
                        backendReady = true;
                        break; // Got HTTP response (even 4xx/5xx) -> backend is listening!
                    }
                } catch { }
                Console.Write(".");
                Thread.Sleep(1000);
            }
            Console.WriteLine(backendReady ? " Backend ready!" : " WARNING: Backend may not be ready.");

            Console.WriteLine("  Waiting for Next.js frontend to be ready (BFF routes compiled)...");
            bool frontendReady = false;
            for (int i = 0; i < 120; i++) {
                try {
                    // Poll /api/auth/me — a real BFF route that requires no auth to reach (returns 401 when unauthenticated)
                    var req = System.Net.WebRequest.Create("http://127.0.0.1:3000/api/auth/me");
                    req.Timeout = 3000;
                    req.Method = "GET";
                    using (var resp = req.GetResponse()) { }
                    frontendReady = true;
                    break;
                } catch (System.Net.WebException ex) {
                    if (ex.Response != null) {
                        frontendReady = true;
                        break; // Any HTTP response (401 Unauthenticated) means Next.js BFF is compiled and serving
                    }
                } catch { }
                Console.Write(".");
                Thread.Sleep(1000);
            }
            Console.WriteLine(frontendReady ? " Frontend ready!" : " WARNING: Frontend BFF may not be ready.");

            // Extra grace period to let all Next.js routes fully compile
            Console.WriteLine("  Waiting 3s grace period before starting Playwright...");
            Thread.Sleep(3000);

            var suitesToRun = GetE2eSuites();
            if (!string.IsNullOrEmpty(targetSpec)) {
                suitesToRun = suitesToRun.FindAll(s => s.TargetPattern.Equals(targetSpec, StringComparison.OrdinalIgnoreCase));
            }

            foreach (var suite in suitesToRun) {
                Console.ForegroundColor = ConsoleColor.Yellow;
                Console.WriteLine(string.Format("\nRunning Playwright Suite: {0} ({1})...", suite.Name, suite.TargetPattern));
                Console.ResetColor();
                var cmdRes = RunCommand(testDir, "cmd.exe", string.Format("/c npx playwright test {0}", suite.TargetPattern));
                var parsed = ParsePlaywrightOutput(cmdRes.Output, cmdRes.ExitCode == 0);
                e2eResults[suite.Key] = parsed;
                PrintResult(suite.Name, parsed);
            }

            // Kill dev servers
            Console.WriteLine("\nStopping dev servers...");
            KillProcessOnPort(3001);
            KillProcessOnPort(3000);
            try { if (backendProc != null && !backendProc.HasExited)  backendProc.Kill();  } catch { }
            try { if (frontendProc != null && !frontendProc.HasExited) frontendProc.Kill(); } catch { }
        } else {
            Console.ForegroundColor = ConsoleColor.DarkGray;
            Console.WriteLine("\n[5/5] Skipping Playwright E2E tests...");
            Console.ResetColor();
        }

        // ── Summary ─────────────────────────────────────────────────────────────
        Console.WriteLine();
        Console.ForegroundColor = ConsoleColor.Cyan;
        Console.WriteLine("╔═══════════════════════════════════════════════════╗");
        Console.WriteLine("║               PETSPOT TEST SUMMARY                ║");
        Console.WriteLine("╠═══════════════════════════════════════════════════╣");

        if (runUnit) {
            foreach (var s in GetUnitSuites()) PrintSummaryRow(s.Name, unitResults[s.Key]);
        } else {
            PrintSummaryRow("Unit Tests (All Modules)", null);
        }

        Console.ForegroundColor = ConsoleColor.Cyan;
        Console.WriteLine("╠═══════════════════════════════════════════════════╣");

        if (runIntegration) {
            foreach (var s in GetIntegSuites()) PrintSummaryRow(s.Name, integResults[s.Key]);
        } else {
            PrintSummaryRow("Integration Tests (All) ", null);
        }

        Console.ForegroundColor = ConsoleColor.Cyan;
        Console.WriteLine("╠═══════════════════════════════════════════════════╣");

        if (runE2e) {
            foreach (var s in GetE2eSuites()) PrintSummaryRow(s.Name, e2eResults[s.Key]);
        } else {
            PrintSummaryRow("Playwright E2E (All)    ", null);
        }

        bool allPassed = true;
        foreach (var kv in unitResults)  if (kv.Value.HasValue && !kv.Value.Value.Passed) allPassed = false;
        foreach (var kv in integResults) if (kv.Value.HasValue && !kv.Value.Value.Passed) allPassed = false;
        foreach (var kv in e2eResults)   if (kv.Value.HasValue && !kv.Value.Value.Passed) allPassed = false;

        Console.ForegroundColor = ConsoleColor.Cyan;
        Console.WriteLine("╠═══════════════════════════════════════════════════╣");
        Console.ForegroundColor = allPassed ? ConsoleColor.Green : ConsoleColor.Red;
        Console.WriteLine(string.Format("║  Overall: {0,-40}║", allPassed ? "ALL TESTS PASSED ✔" : "SOME TESTS FAILED ✘"));
        Console.ForegroundColor = ConsoleColor.Cyan;
        Console.WriteLine("╚═══════════════════════════════════════════════════╝");
        Console.ResetColor();

        // Shutdown Docker
        Console.WriteLine("\nStopping Docker containers...");
        Process.Start(new ProcessStartInfo {
            FileName = "cmd.exe",
            Arguments = "/c docker-compose stop",
            WorkingDirectory = backendDir
        }).WaitForExit();

        Console.WriteLine("\nPress ENTER to exit.");
        Console.ReadLine();
        Environment.Exit(0);
    }

    // ─── LINT / QUALITY GATE MODE ────────────────────────────────────────────────

    static void RunLintMode(string backendDir, string frontendDir) {
        Console.ForegroundColor = ConsoleColor.Cyan;
        Console.WriteLine("\n╔══════════════════════════════════════════════╗");
        Console.WriteLine("║      PetSpot — STATIC ANALYSIS & LINT        ║");
        Console.WriteLine("╚══════════════════════════════════════════════╝\n");
        Console.ResetColor();

        Console.ForegroundColor = ConsoleColor.Yellow;
        Console.WriteLine("[1/4] Checking Backend TypeScript (tsc --noEmit)...");
        Console.ResetColor();
        var beTsc = RunCommand(backendDir, "cmd.exe", "/c npx tsc --noEmit");
        PrintResult("Backend TypeScript", new SuiteResult { Passed = beTsc.ExitCode == 0 });

        Console.ForegroundColor = ConsoleColor.Yellow;
        Console.WriteLine("\n[2/4] Checking Frontend TypeScript (tsc --noEmit)...");
        Console.ResetColor();
        var feTsc = RunCommand(frontendDir, "cmd.exe", "/c npx tsc --noEmit");
        PrintResult("Frontend TypeScript", new SuiteResult { Passed = feTsc.ExitCode == 0 });

        Console.ForegroundColor = ConsoleColor.Yellow;
        Console.WriteLine("\n[3/4] Running Backend Linter (eslint)...");
        Console.ResetColor();
        var beLint = RunCommand(backendDir, "cmd.exe", "/c npm run lint");
        PrintResult("Backend ESLint", new SuiteResult { Passed = beLint.ExitCode == 0 });

        Console.ForegroundColor = ConsoleColor.Yellow;
        Console.WriteLine("\n[4/4] Running Frontend Linter (eslint)...");
        Console.ResetColor();
        var feLint = RunCommand(frontendDir, "cmd.exe", "/c npm run lint");
        PrintResult("Frontend ESLint", new SuiteResult { Passed = feLint.ExitCode == 0 });

        bool allPassed = (beTsc.ExitCode == 0 && feTsc.ExitCode == 0 && beLint.ExitCode == 0 && feLint.ExitCode == 0);
        Console.WriteLine();
        Console.ForegroundColor = allPassed ? ConsoleColor.Green : ConsoleColor.Red;
        Console.WriteLine(string.Format("Overall Quality Gate: {0}", allPassed ? "PASSED ✔" : "FAILED ✘"));
        Console.ResetColor();
    }

    // ─── SEED MODE ───────────────────────────────────────────────────────────────

    static void RunSeedMode(string backendDir) {
        Console.ForegroundColor = ConsoleColor.Cyan;
        Console.WriteLine("\n╔══════════════════════════════════════════════╗");
        Console.WriteLine("║         PetSpot — DATABASE MIGRATION & SEED  ║");
        Console.WriteLine("╚══════════════════════════════════════════════╝\n");
        Console.ResetColor();

        RunCommand(backendDir, "cmd.exe", "/c docker-compose up -d");
        var envVars = LocalEnv();

        Console.ForegroundColor = ConsoleColor.Yellow;
        Console.WriteLine("\nRunning migrations on dev DB...");
        Console.ResetColor();
        RunCommand(backendDir, "cmd.exe", "/c npm run migration:run", envVars);

        Console.ForegroundColor = ConsoleColor.Yellow;
        Console.WriteLine("\nSeeding dev DB...");
        Console.ResetColor();
        var seedRes = RunCommand(backendDir, "cmd.exe", "/c npm run seed", envVars);
        PrintResult("Database Seeding", new SuiteResult { Passed = seedRes.ExitCode == 0 });
    }

    // ─── BUILD MODE ──────────────────────────────────────────────────────────────

    static void RunBuildMode(string backendDir, string frontendDir) {
        Console.ForegroundColor = ConsoleColor.Cyan;
        Console.WriteLine("\n╔══════════════════════════════════════════════╗");
        Console.WriteLine("║            PetSpot — BUILD SUITE             ║");
        Console.WriteLine("╚══════════════════════════════════════════════╝\n");
        Console.ResetColor();

        Console.ForegroundColor = ConsoleColor.Yellow;
        Console.WriteLine("\n[1/2] Building NestJS Backend...");
        Console.ResetColor();
        var beBuild = RunCommand(backendDir, "cmd.exe", "/c npm run build");
        PrintResult("Backend Build", new SuiteResult { Passed = beBuild.ExitCode == 0 });

        Console.ForegroundColor = ConsoleColor.Yellow;
        Console.WriteLine("\n[2/2] Building Next.js Frontend...");
        Console.ResetColor();
        var feBuild = RunCommand(frontendDir, "cmd.exe", "/c npm run build");
        PrintResult("Frontend Build", new SuiteResult { Passed = feBuild.ExitCode == 0 });
    }

    // ─── HELP DISPLAY ────────────────────────────────────────────────────────────

    static void PrintHelp() {
        Console.ForegroundColor = ConsoleColor.Cyan;
        Console.WriteLine("\n==================================================================");
        Console.WriteLine("               🐾 PetSpot Multi-Mode CLI Launcher 🐾               ");
        Console.WriteLine("==================================================================");
        Console.ResetColor();
        Console.WriteLine("Usage: .\\StartPetSpot.exe [mode] [flags]\n");
        Console.WriteLine("Modes & Commands:");
        Console.WriteLine("  (default)            Starts Dev Mode (Docker, Migrations, Backend, Frontend, Browser)");
        Console.WriteLine("  --test               Runs full Local QA Test Suite (Docker, Seed, Unit, Integration, E2E)");
        Console.WriteLine("  --unit               Runs Jest Unit Tests divided by module with PASSED/TOTAL counter");
        Console.WriteLine("  --integration        Runs Supertest Integration Tests divided by module with PASSED/TOTAL counter");
        Console.WriteLine("  --e2e                Runs Playwright E2E Test Suite divided by module with PASSED/TOTAL counter");
        Console.WriteLine("  --lint / --check     Runs Static Analysis (npx tsc --noEmit & npm run lint)");
        Console.WriteLine("  --seed / --db        Runs Database Migrations & Seeds local DB");
        Console.WriteLine("  --build              Compiles Backend & Frontend production bundles");
        Console.WriteLine("  --help / -h          Displays this CLI usage menu");
        Console.WriteLine("\nTargeted E2E Suites:");
        Console.WriteLine("  --e2eauth            Runs Auth E2E suite (e2e/auth.e2e.spec.ts)");
        Console.WriteLine("  --e2epets            Runs Pets E2E suite (e2e/pets.e2e.spec.ts)");
        Console.WriteLine("  --e2esocial          Runs Social Feed E2E suite (e2e/social.e2e.spec.ts)");
        Console.WriteLine("  --e2ematchmaking     Runs Matchmaking E2E suite (e2e/matchmaking.e2e.spec.ts)");
        Console.WriteLine("  --e2emessages        Runs Messaging E2E suite (e2e/messages.e2e.spec.ts)");
        Console.WriteLine("\nFlags:");
        Console.WriteLine("  --no-docker / --cloud Skips Docker container startup (uses .env cloud services)");
        Console.WriteLine("==================================================================\n");
    }

    // ─── ENTRY POINT ─────────────────────────────────────────────────────────────

    static void Main(string[] args) {
        string baseDir     = AppDomain.CurrentDomain.BaseDirectory;
        string backendDir  = Path.Combine(baseDir, "petspot-backend");
        string frontendDir = Path.Combine(baseDir, "petspot-frontend");
        string testDir     = Path.Combine(baseDir, "petspot-test");

        HashSet<string> argSet = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var a in args) {
            argSet.Add(a.TrimStart('-'));
        }

        if (argSet.Contains("help") || argSet.Contains("h") || argSet.Contains("?") || argSet.Contains("-help")) {
            PrintHelp();
            return;
        }

        if (argSet.Contains("lint") || argSet.Contains("check") || argSet.Contains("tsc")) {
            RunLintMode(backendDir, frontendDir);
            return;
        }

        if (argSet.Contains("seed") || argSet.Contains("db") || argSet.Contains("migrate")) {
            RunSeedMode(backendDir);
            return;
        }

        if (argSet.Contains("build")) {
            RunBuildMode(backendDir, frontendDir);
            return;
        }

        string targetSpec = "";
        if (argSet.Contains("e2eauth") || argSet.Contains("auth")) targetSpec = "e2e/auth.e2e.spec.ts";
        else if (argSet.Contains("e2epets") || argSet.Contains("pets")) targetSpec = "e2e/pets.e2e.spec.ts";
        else if (argSet.Contains("e2esocial") || argSet.Contains("social")) targetSpec = "e2e/social.e2e.spec.ts";
        else if (argSet.Contains("e2ematchmaking") || argSet.Contains("matchmaking") || argSet.Contains("e2ematch")) targetSpec = "e2e/matchmaking.e2e.spec.ts";
        else if (argSet.Contains("e2emessages") || argSet.Contains("messages") || argSet.Contains("e2emsg")) targetSpec = "e2e/messages.e2e.spec.ts";

        bool isTestMode = argSet.Contains("test") || argSet.Contains("e2e") || argSet.Contains("unit") || argSet.Contains("integration") || !string.IsNullOrEmpty(targetSpec);
        bool noDocker   = argSet.Contains("no-docker") || argSet.Contains("nodocker") || argSet.Contains("cloud");

        if (isTestMode) {
            bool hasE2eFlag   = argSet.Contains("e2e") || !string.IsNullOrEmpty(targetSpec);
            bool hasUnitFlag  = argSet.Contains("unit");
            bool hasIntegFlag = argSet.Contains("integration");

            // If an E2E flag or suite target is specified, skip unit & integration
            bool runUnit        = !hasE2eFlag && (!hasIntegFlag || hasUnitFlag);
            bool runIntegration = !hasE2eFlag && (!hasUnitFlag || hasIntegFlag);
            bool runE2e         = !hasUnitFlag && !hasIntegFlag || hasE2eFlag;

            RunTestMode(backendDir, frontendDir, testDir, runUnit, runIntegration, runE2e, targetSpec);
        } else {
            RunDevMode(backendDir, frontendDir, !noDocker);
        }
    }
}
