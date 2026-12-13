<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use PhpOffice\PhpSpreadsheet\IOFactory;

/**
 * Parses an uploaded recipient list (.csv / .xlsx / .xls) into a de-duplicated
 * array of ['email' => ..., 'name' => ...] rows.
 *
 * Column detection is forgiving: it looks for header cells named like "email"
 * and "name"; failing that it treats the first column as email and the second
 * as name. Rows without a valid email address are skipped.
 */
class RecipientListParser
{
    /**
     * @return array{recipients: array<int, array{email: string, name: ?string}>, skipped: int}
     */
    public function parse(UploadedFile $file): array
    {
        $extension = strtolower($file->getClientOriginalExtension());

        $rows = $extension === 'csv'
            ? $this->readCsv($file->getRealPath())
            : $this->readSpreadsheet($file->getRealPath());

        return $this->normalise($rows);
    }

    /**
     * Rows one at a time, so a big file never sits in memory as a whole.
     *
     * @return \Generator<int, array<int, mixed>>
     */
    private function readCsv(string $path): \Generator
    {
        $handle = fopen($path, 'r');
        if ($handle === false) {
            return;
        }

        try {
            while (($data = fgetcsv($handle, 0, ',', '"', '\\')) !== false) {
                yield $data;
            }
        } finally {
            fclose($handle);
        }
    }

    /**
     * Rows of the first sheet, values only.
     *
     * A plain IOFactory::load() reads every sheet with all its styling and
     * then computes every formula; a 30k-row workbook could need hundreds of
     * MB and kill the request. Here only cell values of the first sheet are
     * read, and rows are handed out one by one.
     *
     * @return \Generator<int, array<int, mixed>>
     */
    private function readSpreadsheet(string $path): \Generator
    {
        $reader = IOFactory::createReaderForFile($path);
        $reader->setReadDataOnly(true);
        $reader->setReadEmptyCells(false);

        if (method_exists($reader, 'listWorksheetNames')) {
            $names = $reader->listWorksheetNames($path);
            if ($names !== []) {
                $reader->setLoadSheetsOnly([$names[0]]);
            }
        }

        $sheet = $reader->load($path)->getSheet(0);

        foreach ($sheet->getRowIterator() as $row) {
            $cells = [];
            $cellIterator = $row->getCellIterator();
            $cellIterator->setIterateOnlyExistingCells(false);
            foreach ($cellIterator as $cell) {
                $cells[] = $cell->getValue();
            }
            yield $cells;
        }
    }

    /**
     * Turn raw rows into clean, de-duplicated recipient records.
     *
     * The first row decides the columns: a header naming "email" (and
     * optionally "name") is used and skipped; otherwise column 0 is the email
     * and column 1, if there is one, the name.
     *
     * @param  iterable<int, array<int, mixed>>  $rows
     * @return array{recipients: array<int, array{email: string, name: ?string}>, skipped: int}
     */
    private function normalise(iterable $rows): array
    {
        $recipients = [];
        $seen = [];
        $skipped = 0;
        $emailIdx = null;
        $nameIdx = null;
        $first = true;

        foreach ($rows as $row) {
            if ($first) {
                $first = false;
                [$emailIdx, $nameIdx, $isHeader] = $this->resolveColumns($row);
                if ($isHeader) {
                    continue;
                }
            }

            $email = strtolower(trim((string) ($row[$emailIdx] ?? '')));

            if ($email === '' || ! filter_var($email, FILTER_VALIDATE_EMAIL)) {
                $skipped++;

                continue;
            }

            if (isset($seen[$email])) {
                continue;
            }
            $seen[$email] = true;

            $name = $nameIdx !== null ? trim((string) ($row[$nameIdx] ?? '')) : '';

            $recipients[] = [
                'email' => $email,
                'name' => $name !== '' ? $name : null,
            ];
        }

        return ['recipients' => $recipients, 'skipped' => $skipped];
    }

    /**
     * Which columns hold the email and name, and whether the first row is a
     * header to skip.
     *
     * @param  array<int, mixed>  $firstRow
     * @return array{0: int, 1: ?int, 2: bool}
     */
    private function resolveColumns(array $firstRow): array
    {
        $cells = array_map(fn ($c) => strtolower(trim((string) $c)), array_values($firstRow));

        $emailIdx = null;
        $nameIdx = null;
        foreach ($cells as $i => $value) {
            if ($emailIdx === null && str_contains($value, 'email')) {
                $emailIdx = $i;
            }
            if ($nameIdx === null && str_contains($value, 'name')) {
                $nameIdx = $i;
            }
        }

        if ($emailIdx !== null) {
            return [$emailIdx, $nameIdx, true];
        }

        // No header: column 0 is the email, column 1 (if present) the name.
        return [0, count($cells) > 1 ? 1 : null, false];
    }
}
