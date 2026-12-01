using System;
using System.Diagnostics;
using System.IO.Ports;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;

// Native serial probe for the installed Windows bridge. No shell or policy changes.
internal static class ProbeFirmware {
    private static int Main(string[] args) {
        if (args.Length != 1 || !Regex.IsMatch(args[0], @"^COM[1-9]\d{0,2}$", RegexOptions.IgnoreCase)) {
            Console.Error.WriteLine("Invalid COM port.");
            return 2;
        }
        try {
            using (var serial = new SerialPort(args[0], 9600, Parity.None, 8, StopBits.One)) {
                serial.NewLine = "\n";
                serial.ReadTimeout = 250;
                serial.WriteTimeout = 500;
                serial.DtrEnable = true;
                serial.Open();
                Thread.Sleep(1800);
                serial.DiscardInBuffer();
                var watch = Stopwatch.StartNew();
                while (watch.ElapsedMilliseconds < 4000) {
                    serial.WriteLine("CL:HELLO");
                    long until = Math.Min(4000, watch.ElapsedMilliseconds + 700);
                    while (watch.ElapsedMilliseconds < until) {
                        try {
                            string line = serial.ReadLine().Trim();
                            if (line.StartsWith("CL:LIVE:", StringComparison.Ordinal) && line.Length > 8) {
                                Console.WriteLine(new JavaScriptSerializer().Serialize(new {
                                    present = true, version = line.Substring(8), response = line
                                }));
                                return 0;
                            }
                        } catch (TimeoutException) { }
                    }
                }
                Console.WriteLine(new JavaScriptSerializer().Serialize(new {
                    present = false, version = "", response = ""
                }));
                return 0;
            }
        } catch (Exception ex) {
            // A busy or denied port must not be mistaken for missing firmware.
            Console.Error.WriteLine("Serial probe failed (" + args[0] + "): " + ex.Message);
            return 1;
        }
    }
}
