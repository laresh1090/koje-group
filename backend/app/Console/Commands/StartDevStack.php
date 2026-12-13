<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Symfony\Component\Process\Process;

/**
 * Boots the whole local stack in one terminal: the Laravel API, the queue
 * worker, and the Next.js frontend.
 *
 * This exists alongside `composer dev`, which runs the backend's *Vite* dev
 * server rather than the Next.js app in ../frontend — so it never actually
 * serves the site on :3000.
 *
 * Output from each process is prefixed and interleaved. Ctrl+C stops all of
 * them; if any one dies, the rest are torn down so you are never left with a
 * half-running stack that looks healthy.
 */
class StartDevStack extends Command
{
    protected $signature = 'dev:start
        {--api-port=1000 : Port for the Laravel API}
        {--web-port=3000 : Port for the Next.js frontend}
        {--no-web : Skip the frontend (API + queue only)}
        {--no-queue : Skip the queue worker}
        {--queue-tries=1 : Attempts per job before it is marked failed}';

    protected $description = 'Run the API, queue worker, and Next.js frontend together.';

    /** ANSI colours cycled across process labels. */
    private const COLOURS = ['blue', 'magenta', 'yellow', 'cyan'];

    /** @var array<string, string> Process name => output colour. */
    private array $labels = [];

    public function handle(): int
    {
        $apiPort = (int) $this->option('api-port');
        $webPort = (int) $this->option('web-port');

        $frontendPath = realpath(base_path('../frontend'));

        if (! $this->option('no-web') && ($frontendPath === false || ! is_dir($frontendPath))) {
            $this->components->error('Frontend not found at ../frontend — run with --no-web to start the API and queue only.');

            return self::FAILURE;
        }

        // Fail fast on a taken port: otherwise `artisan serve` exits seconds
        // later and the stack tears itself down with a confusing message.
        foreach ($this->portsToCheck($apiPort, $webPort) as $label => $port) {
            if ($this->portInUse($port)) {
                $this->components->error("Port {$port} ({$label}) is already in use.");
                $this->line("  Stop it with <fg=yellow>php artisan dev:stop</> (or pass a different --{$label}-port).");

                return self::FAILURE;
            }
        }

        $specs = [];

        $specs['api'] = [
            'cmd' => [PHP_BINARY, 'artisan', 'serve', '--port='.$apiPort],
            'cwd' => base_path(),
        ];

        if (! $this->option('no-queue')) {
            $specs['queue'] = [
                // queue:listen (not queue:work) picks up code changes without a
                // manual restart — the right trade-off in development.
                'cmd' => [PHP_BINARY, 'artisan', 'queue:listen', '--tries='.(int) $this->option('queue-tries'), '--timeout=0'],
                'cwd' => base_path(),
            ];
        }

        if (! $this->option('no-web')) {
            $specs['web'] = [
                'cmd' => [$this->npmBinary(), 'run', 'dev', '--', '--port='.$webPort],
                'cwd' => $frontendPath,
            ];
        }

        /** @var array<string, Process> $processes */
        $processes = [];

        foreach (array_values(array_keys($specs)) as $i => $name) {
            $spec = $specs[$name];

            $process = new Process($spec['cmd'], $spec['cwd'], null, null, null);
            $process->setPty(false);
            $process->start();

            $processes[$name] = $process;
            $this->labels[$name] = self::COLOURS[$i % count(self::COLOURS)];
        }

        $this->newLine();
        $this->components->info('Dev stack running — press Ctrl+C to stop everything.');
        $this->line("  <fg=blue>API</>      http://localhost:{$apiPort}");
        if (! $this->option('no-web')) {
            $this->line("  <fg=yellow>Frontend</> http://localhost:{$webPort}");
        }
        if (! $this->option('no-queue')) {
            $this->line('  <fg=magenta>Queue</>    listening');
        }
        $this->newLine();

        // Ctrl+C must stop the children, not orphan them. Children are not in
        // this process's signal group on any platform here, so an unhandled
        // interrupt leaves `artisan serve`/`npm` running and holding the ports.
        $this->registerShutdownHandlers($processes);

        return $this->supervise($processes);
    }

    /**
     * Make sure the children die with us, whichever way we exit.
     *
     * Three paths have to be covered:
     *  - POSIX signals (pcntl), where available;
     *  - the Windows console control handler, which is what Ctrl+C actually
     *    triggers there — pcntl does not exist on Windows, so without this the
     *    stack is orphaned and keeps holding :1000/:3000;
     *  - a plain shutdown (normal return, fatal error), via register_shutdown_function.
     *
     * @param  array<string, Process>  $processes
     */
    private function registerShutdownHandlers(array $processes): void
    {
        $stop = function () use ($processes) {
            $this->stopAll($processes);
        };

        // Covers normal exit and fatals; harmless if a handler below ran first,
        // since stopAll() skips processes that have already stopped.
        register_shutdown_function($stop);

        if (function_exists('pcntl_async_signals') && function_exists('pcntl_signal')) {
            pcntl_async_signals(true);

            foreach ([SIGINT, SIGTERM] as $signal) {
                pcntl_signal($signal, function () use ($stop) {
                    $stop();
                    exit(self::SUCCESS);
                });
            }
        }

        if (function_exists('sapi_windows_set_ctrl_handler')) {
            sapi_windows_set_ctrl_handler(function () use ($stop) {
                $stop();
                exit(self::SUCCESS);
            });
        }
    }

    /**
     * Pump output until a process exits, then stop the rest.
     *
     * @param  array<string, Process>  $processes
     */
    private function supervise(array $processes): int
    {
        while (true) {
            $running = false;

            foreach ($processes as $name => $process) {
                $this->relay($name, $process);

                if ($process->isRunning()) {
                    $running = true;

                    continue;
                }

                // One died — bring down the rest rather than leave a partial stack.
                $code = $process->getExitCode() ?? 0;
                $this->newLine();
                $this->components->warn("[{$name}] exited with code {$code} — stopping the remaining processes.");

                $this->stopAll($processes);

                return $code === 0 ? self::SUCCESS : self::FAILURE;
            }

            if (! $running) {
                return self::SUCCESS;
            }

            usleep(100_000);
        }
    }

    /**
     * Print any buffered output from a process, prefixed with its label.
     */
    private function relay(string $name, Process $process): void
    {
        $colour = $this->labels[$name] ?? 'white';

        foreach ([$process->getIncrementalOutput(), $process->getIncrementalErrorOutput()] as $chunk) {
            if ($chunk === '') {
                continue;
            }

            foreach (preg_split('/\r\n|\r|\n/', rtrim($chunk)) as $line) {
                if (trim($line) === '') {
                    continue;
                }

                $this->line("<fg={$colour}>[{$name}]</> {$line}");
            }
        }
    }

    /**
     * @param  array<string, Process>  $processes
     */
    private function stopAll(array $processes): void
    {
        foreach ($processes as $process) {
            if (! $process->isRunning()) {
                continue;
            }

            // `npm run dev` spawns Next.js as a grandchild, and `artisan serve`
            // spawns the PHP dev server. Stopping only the direct child leaves
            // those holding the ports, so kill the whole tree on Windows.
            if (PHP_OS_FAMILY === 'Windows' && ($pid = $process->getPid()) !== null) {
                (new Process(['taskkill', '/F', '/T', '/PID', (string) $pid]))->run();
            }

            $process->stop(5);
        }
    }

    /**
     * @return array<string, int>
     */
    private function portsToCheck(int $apiPort, int $webPort): array
    {
        $ports = ['api' => $apiPort];

        if (! $this->option('no-web')) {
            $ports['web'] = $webPort;
        }

        return $ports;
    }

    private function portInUse(int $port): bool
    {
        $connection = @fsockopen('127.0.0.1', $port, $errno, $errstr, 0.5);

        if ($connection === false) {
            return false;
        }

        fclose($connection);

        return true;
    }

    private function npmBinary(): string
    {
        // Symfony\Process does not resolve .cmd shims on Windows via PATH.
        return PHP_OS_FAMILY === 'Windows' ? 'npm.cmd' : 'npm';
    }
}
