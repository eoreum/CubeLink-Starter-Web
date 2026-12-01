using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;

class Launcher {
    [STAThread]
    static void Main() {
        string root = AppDomain.CurrentDomain.BaseDirectory;
        var start = new ProcessStartInfo(Path.Combine(root, "node.exe"), "server.mjs");
        start.WorkingDirectory = root;
        start.UseShellExecute = false;
        start.CreateNoWindow = true;
        start.EnvironmentVariables["CUBELINK_BRIDGE_VERSION"] = "1.3.3";
        start.EnvironmentVariables["ARDUINO_CLI"] = Path.Combine(root, "tools", "arduino-cli.exe");
        start.EnvironmentVariables["ARDUINO_DIRECTORIES_DATA"] = Path.Combine(root, "data");
        start.EnvironmentVariables["ARDUINO_DIRECTORIES_USER"] = Path.Combine(root, "user");
        start.EnvironmentVariables["ARDUINO_DIRECTORIES_DOWNLOADS"] = Path.Combine(root, "cache");
        // Retain diagnostics instead of silently losing errors from the hidden process.
        string log = Path.Combine(root, "bridge.log");
        object gate = new object();
        Action<string> record = line => {
            if (line == null) return;
            lock (gate) {
                try { File.AppendAllText(log, DateTime.Now.ToString("s") + " " + line + Environment.NewLine); }
                catch (IOException) { }
                catch (UnauthorizedAccessException) { }
            }
        };
        start.RedirectStandardOutput = true;
        start.RedirectStandardError = true;
        try {
            using (var mutex = new System.Threading.Mutex(false, @"Local\CubeLinkStarterOfflineBridge")) {
                if (!mutex.WaitOne(0)) return;
                try {
                    using (var child = new Process()) {
                        child.StartInfo = start;
                        child.OutputDataReceived += (sender, e) => record(e.Data);
                        child.ErrorDataReceived += (sender, e) => record(e.Data);
                        child.Start();
                        child.BeginOutputReadLine();
                        child.BeginErrorReadLine();
                        child.WaitForExit();
                        record("Bridge process exited: " + child.ExitCode);
                    }
                } finally { mutex.ReleaseMutex(); }
            }
        }
        catch (Exception error) {
            record(error.ToString());
            MessageBox.Show(error.Message, "CubeLink Starter Bridge");
        }
    }
}
