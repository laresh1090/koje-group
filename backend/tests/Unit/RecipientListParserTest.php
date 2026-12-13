<?php

namespace Tests\Unit;

use App\Services\RecipientListParser;
use Illuminate\Http\UploadedFile;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use PHPUnit\Framework\TestCase;

class RecipientListParserTest extends TestCase
{
    private function csv(string $content): UploadedFile
    {
        $path = tempnam(sys_get_temp_dir(), 'rl').'.csv';
        file_put_contents($path, $content);

        return new UploadedFile($path, 'list.csv', 'text/csv', null, true);
    }

    /** @param  list<list<mixed>>  $rows */
    private function xlsx(array $rows, bool $extraSheet = false): UploadedFile
    {
        $book = new Spreadsheet;
        $book->getActiveSheet()->fromArray($rows);

        if ($extraSheet) {
            $book->createSheet()->fromArray([['email'], ['other-sheet@example.com']]);
        }

        $path = tempnam(sys_get_temp_dir(), 'rl').'.xlsx';
        (new Xlsx($book))->save($path);

        return new UploadedFile($path, 'list.xlsx', null, null, true);
    }

    public function test_csv_with_a_header_uses_the_named_columns(): void
    {
        $result = (new RecipientListParser)->parse(
            $this->csv("Full Name,Email Address\nAda,ADA@example.com\nGrace,grace@example.com\n")
        );

        $this->assertSame([
            ['email' => 'ada@example.com', 'name' => 'Ada'],
            ['email' => 'grace@example.com', 'name' => 'Grace'],
        ], $result['recipients']);
        $this->assertSame(0, $result['skipped']);
    }

    public function test_csv_without_a_header_reads_email_then_name(): void
    {
        $result = (new RecipientListParser)->parse(
            $this->csv("ada@example.com,Ada\nnot-an-email,X\nada@example.com,Again\n")
        );

        $this->assertSame([['email' => 'ada@example.com', 'name' => 'Ada']], $result['recipients']);
        $this->assertSame(1, $result['skipped']);
    }

    public function test_an_empty_file_gives_no_recipients(): void
    {
        $result = (new RecipientListParser)->parse($this->csv(''));

        $this->assertSame(['recipients' => [], 'skipped' => 0], $result);
    }

    public function test_xlsx_reads_only_the_first_sheet(): void
    {
        $result = (new RecipientListParser)->parse($this->xlsx([
            ['Name', 'Email'],
            ['Ada', 'ada@example.com'],
            ['Grace', 'grace@example.com'],
            ['Broken', ''],
        ], extraSheet: true));

        $this->assertSame(
            ['ada@example.com', 'grace@example.com'],
            array_column($result['recipients'], 'email'),
        );
        $this->assertSame(1, $result['skipped']);
    }

    public function test_a_large_xlsx_parses_within_a_modest_memory_budget(): void
    {
        $rows = [['email', 'name']];
        for ($i = 1; $i <= 5000; $i++) {
            $rows[] = ["person{$i}@example.com", "Person {$i}"];
        }
        $file = $this->xlsx($rows);

        $before = memory_get_usage();
        $result = (new RecipientListParser)->parse($file);
        $used = memory_get_peak_usage() - $before;

        $this->assertCount(5000, $result['recipients']);
        $this->assertLessThan(64 * 1024 * 1024, $used);
    }
}
