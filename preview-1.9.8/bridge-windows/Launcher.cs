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
        start.EnvironmentVariables["ARDUINO_CLI"] = Path.Combine(root, "tools", "arduino-cli.exe");
        start.EnvironmentVariables["ARDUINO_DIRECTORIES_DATA"] = Path.Combine(root, "data");
        start.EnvironmentVariables["ARDUINO_DIRECTORIES_USER"] = Path.Combine(root, "user");
        start.EnvironmentVariables["ARDUINO_DIRECTORIES_DOWNLOADS"] = Path.Combine(root, "cache");
        try { Process.Start(start); }
        catch (Exception error) { MessageBox.Show(error.Message, "CubeLink Starter Bridge"); }
    }
}
