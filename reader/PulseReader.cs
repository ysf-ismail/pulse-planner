// Reads live heart rate from any band that uses the standard Bluetooth Heart Rate Profile.
// Prints one JSON object per line. Never pairs, never writes health data to the band.
// Usage: PulseReader.exe [part of the band's name]
using System;
using System.Collections.Generic;
using System.Linq;
using Windows.Storage.Streams;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using Windows.Devices.Bluetooth;
using Windows.Devices.Bluetooth.Advertisement;
using Windows.Devices.Bluetooth.GenericAttributeProfile;
using Windows.Foundation;

static class PulseReader
{
    static readonly Guid HeartService = new Guid("0000180d-0000-1000-8000-00805f9b34fb");
    static readonly Guid HeartMeasure = new Guid("00002a37-0000-1000-8000-00805f9b34fb");
    static readonly object Gate = new object();
    static long lastBeat;

    static Task<T> Get<T>(IAsyncOperation<T> op)
    {
        var t = new TaskCompletionSource<T>();
        op.Completed = (o, st) =>
        {
            if (st == AsyncStatus.Completed) { try { t.TrySetResult(o.GetResults()); } catch (Exception e) { t.TrySetException(e); } }
            else t.TrySetException(o.ErrorCode ?? new Exception("Bluetooth request stopped."));
        };
        return t.Task;
    }

    static byte[] Bytes(IBuffer b)
    {
        var d = new byte[b.Length];
        if (d.Length > 0) DataReader.FromBuffer(b).ReadBytes(d);
        return d;
    }

    static string Q(string s)
    {
        var b = new StringBuilder("\"");
        foreach (char c in s ?? "")
        {
            if (c == '"' || c == '\\') b.Append('\\').Append(c);
            else if (c < 32) b.Append(' ');
            else if (c > 126) b.Append("\\u").Append(((int)c).ToString("x4"));
            else b.Append(c);
        }
        return b.Append('"').ToString();
    }

    static void Say(string json) { lock (Gate) { Console.Out.WriteLine(json); Console.Out.Flush(); } }
    static void State(string s, string detail) { Say("{\"type\":\"state\",\"state\":" + Q(s) + ",\"detail\":" + Q(detail) + "}"); }

    static int Main(string[] args)
    {
        string want = args.Length > 0 ? args[0] : "";
        // Stop when the parent closes our input, so no reader is ever left running.
        var t = new Thread(() => { try { while (Console.In.ReadLine() != null) { } } catch { } Environment.Exit(0); });
        t.IsBackground = true; t.Start();
        try { Run(want).GetAwaiter().GetResult(); }
        catch (Exception e) { State("error", e.Message); return 1; }
        return 0;
    }

    static async Task Run(string want)
    {
        var adapter = await Get(BluetoothAdapter.GetDefaultAsync());
        if (adapter == null) { State("no_bluetooth", "This laptop has no Bluetooth adapter."); return; }
        var radio = await Get(adapter.GetRadioAsync());
        if (radio == null || radio.State != Windows.Devices.Radios.RadioState.On) { State("bluetooth_off", "Bluetooth is turned off."); return; }
        while (true)
        {
            var addr = await Find(want);
            try { await Listen(addr); }
            catch (Exception e) { State("lost", e.Message); }
            await Task.Delay(2000);
        }
    }

    static async Task<ulong> Find(string want)
    {
        State("searching", "");
        var seen = new Dictionary<ulong, string>();
        var told = "";
        var w = new BluetoothLEAdvertisementWatcher();
        w.ScanningMode = BluetoothLEScanningMode.Active;
        w.AdvertisementFilter.Advertisement.ServiceUuids.Add(HeartService);
        w.Received += (s, a) =>
        {
            lock (seen)
            {
                string old; seen.TryGetValue(a.BluetoothAddress, out old);
                string n = a.Advertisement.LocalName;
                if (string.IsNullOrEmpty(n)) n = old ?? "";
                seen[a.BluetoothAddress] = n;
            }
        };
        w.Start();
        try
        {
            while (true)
            {
                await Task.Delay(3000);
                if (w.Status == BluetoothLEAdvertisementWatcherStatus.Aborted) throw new Exception("Windows stopped the Bluetooth search.");
                KeyValuePair<ulong, string>[] all;
                lock (seen) all = seen.ToArray();
                if (want != "")
                {
                    var hit = all.Where(x => x.Value.IndexOf(want, StringComparison.OrdinalIgnoreCase) >= 0).ToArray();
                    if (hit.Length > 0) return hit[0].Key;
                }
                else if (all.Select(x => x.Value).Distinct().Count() == 1) return all[0].Key;
                if (all.Length > 0)
                {
                    var names = string.Join(",", all.Select(x => x.Value).Distinct().Select(Q));
                    if (names != told) { told = names; Say("{\"type\":\"choose\",\"names\":[" + names + "]}"); }
                }
            }
        }
        finally { w.Stop(); }
    }

    static async Task Listen(ulong addr)
    {
        State("connecting", "");
        using (var dev = await Get(BluetoothLEDevice.FromBluetoothAddressAsync(addr)))
        {
            if (dev == null) throw new Exception("The band went out of reach.");
            var sr = await Get(dev.GetGattServicesForUuidAsync(HeartService, BluetoothCacheMode.Uncached));
            if (sr.Status == GattCommunicationStatus.AccessDenied) { State("needs_pairing", dev.Name); await Task.Delay(8000); return; }
            if (sr.Status != GattCommunicationStatus.Success || sr.Services.Count == 0) throw new Exception("Could not open the heart rate service (" + sr.Status + ").");
            using (var service = sr.Services[0])
            {
                var cr = await Get(service.GetCharacteristicsForUuidAsync(HeartMeasure, BluetoothCacheMode.Uncached));
                if (cr.Status != GattCommunicationStatus.Success || cr.Characteristics.Count == 0) throw new Exception("Could not read heart rate (" + cr.Status + ").");
                var ch = cr.Characteristics[0];
                TypedEventHandler<GattCharacteristic, GattValueChangedEventArgs> on = (s, a) => Beat(Bytes(a.CharacteristicValue));
                ch.ValueChanged += on;
                try
                {
                    var st = await Get(ch.WriteClientCharacteristicConfigurationDescriptorWithResultAsync(GattClientCharacteristicConfigurationDescriptorValue.Notify));
                    if (st.Status == GattCommunicationStatus.AccessDenied || (st.ProtocolError.HasValue && (st.ProtocolError.Value == 5 || st.ProtocolError.Value == 15)))
                    { State("needs_pairing", dev.Name); await Task.Delay(8000); return; }
                    if (st.Status != GattCommunicationStatus.Success) throw new Exception("The band refused to send heart rate (" + st.Status + ").");
                    Interlocked.Exchange(ref lastBeat, DateTime.UtcNow.Ticks);
                    State("live", dev.Name);
                    while (true)
                    {
                        await Task.Delay(1000);
                        if (dev.ConnectionStatus != BluetoothConnectionStatus.Connected) throw new Exception("The band disconnected.");
                        if (DateTime.UtcNow.Ticks - Interlocked.Read(ref lastBeat) > TimeSpan.FromSeconds(30).Ticks) throw new Exception("No heart rate for 30 seconds.");
                    }
                }
                finally { ch.ValueChanged -= on; }
            }
        }
    }

    static void Beat(byte[] d)
    {
        if (d.Length < 2) return;
        int flags = d[0], i = 1, bpm;
        if ((flags & 1) != 0) { if (d.Length < 3) return; bpm = d[1] | d[2] << 8; i = 3; } else { bpm = d[1]; i = 2; }
        bool contact = (flags & 4) == 0 || (flags & 2) != 0;
        if ((flags & 8) != 0) i += 2;
        var rr = new List<string>();
        if ((flags & 16) != 0) for (; i + 1 < d.Length; i += 2) rr.Add(((d[i] | d[i + 1] << 8) * 1000 / 1024).ToString());
        Interlocked.Exchange(ref lastBeat, DateTime.UtcNow.Ticks);
        Say("{\"type\":\"beat\",\"bpm\":" + bpm + ",\"contact\":" + (contact ? "true" : "false") + ",\"rr\":[" + string.Join(",", rr) + "]}");
    }
}
