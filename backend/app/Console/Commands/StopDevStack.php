<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Symfony\Component\Process\Process;

/**
 * Frees the dev-stack ports.
 *
 * `dev:start` stops its children on a normal Ctrl+C, but a hard kill of the
 * supervisor (closing the terminal, Stop-Process -Force, a crash) leaves them
 * running and holding :1000/:3000 — no process can clean up after SIGKILL. This
 * command is the recovery path, and is safe to run when nothing is listening.
 */
class StopDevStack extends Command
{
    protected $signature = 'dev:stop
        {--api-port=1000 : Port for the Laravel API}
        {--web-port=3000 : Port for the Next.js frontend}';

    protected $description = 'Stop anything left listening on the dev-stack ports.';

    public function handle(): int
    {
        $ports = [
            'api' => (int) $this->option('api-port'),
            'web' => (int) $this->option('web-port'),
        ];

        $stopped = 0;

        foreach ($ports as $label => $port) {
            $pids = $this->pidsListeningOn($port);

            if ($pids === []) {
                $this->line("  <fg=gray>{$label}</> :{$port} — nothing listening");

                continue;
            }

            foreach ($pids as $pid) {
                if ($this->killTree($pid)) {
                    $this->line("  <fg=green>stopped</> {$label} :{$port} (pid {$pid})");
                    $stopped++;
                } else {
                    $this->line("  <fg=red>failed</> to stop {$label} :{$port} (pid {$pid})");
                }
            }
        }

        // The queue worker binds no port, so it cannot be found by the sweep
        // above — match it on its command line instead.
        foreach ($this->queueWorkerPids() as $pid) {
            if ($this->killTree($pid)) {
                $this->line("  <fg=green>stopped</> queue worker (pid {$pid})");
                $stopped++;
            }
        }

        $this->newLine();
        $this->components->info($stopped === 0 ? 'Nothing to stop.' : "Stopped {$stopped} process(es).");

        return self::SUCCESS;
    }

    /**
     * PIDs of queue workers started for this project.
     *
     * @return array<int, int>
     */
    private function queueWorkerPids(): array
    {
        if (PHP_OS_FAMILY !== 'Windows') {
            $process = Process::fromShellCommandline("pgrep -f 'artisan queue:(listen|work)'");
            $process->run();

            return array_values(array_filter(array_map(
                'intval',
                preg_split('/\s+/', trim($process->getOutput())) ?: []
            )));
        }

        // CommandLine is only exposed via WMI/CIM, not tasklist.
        $process = new Process([
            'powershell', '-NoProfile', '-NonInteractive', '-Command',
            "Get-CimInstance Win32_Process -Filter \"Name='php.exe'\" | ".
            "Where-Object { \$_.CommandLine -match 'artisan queue:(listen|work)' } | ".
            'Select-Object -ExpandProperty ProcessId',
        ]);
        $process->run();

        $pids = [];

        foreach (preg_split('/\r\n|\r|\n/', trim($process->getOutput())) as $line) {
            $pid = (int) trim($line);

            if ($pid > 0) {
                $pids[$pid] = $pid;
            }
        }

        return array_values($pids);
    }

    /**
     * PIDs listening on a TCP port.
     *
     * @return array<int, int>
     */
    private function pidsListeningOn(int $port): array
    {
        // Run the lister directly and filter in PHP rather than piping through
        // findstr/grep: the shell built-ins are not reliably resolvable in the
        // environment artisan runs under, which silently yields no matches.
        $process = PHP_OS_FAMILY === 'Windows'
            ? new Process(['netstat', '-ano', '-p', 'TCP'])
            : Process::fromShellCommandline("lsof -nP -iTCP:{$port} -sTCP:LISTEN -t");

        $process->run();

        $output = trim($process->getOutput());

        if ($output === '') {
            return [];
        }

        $pids = [];

        foreach (preg_split('/\r\n|\r|\n/', $output) as $line) {
            if (PHP_OS_FAMILY === 'Windows') {
                // "  TCP    127.0.0.1:1000   0.0.0.0:0   LISTENING   1234"
                if (! str_contains($line, 'LISTENING')) {
                    continue;
                }

                $columns = preg_split('/\s+/', trim($line));

                // Match the port on the *local address* column specifically, so
                // :1000 does not also match :10000 or a remote address.
                if (! isset($columns[1]) || ! preg_match('/:'.$port.'$/', $columns[1])) {
                    continue;
                }

                $pid = (int) end($columns);
            } else {
                $pid = (int) trim($line);
            }

            if ($pid > 0) {
                $pids[$pid] = $pid;
            }
        }

        return array_values($pids);
    }

    private function killTree(int $pid): bool
    {
        // /T also takes the grandchildren: `npm` spawns Next.js, `artisan serve`
        // spawns the PHP dev server.
        $process = PHP_OS_FAMILY === 'Windows'
            ? new Process(['taskkill', '/F', '/T', '/PID', (string) $pid])
            : Process::fromShellCommandline("pkill -TERM -P {$pid}; kill -TERM {$pid}");

        $process->run();

        return $process->isSuccessful();
    }
}
