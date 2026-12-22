<?php

namespace App\Services;

use ZipArchive;

class SimpleXlsxReader
{
    /**
     * Read the first worksheet of an .xlsx file into an array of rows.
     */
    public function readRows(string $filePath): array
    {
        $zip = new ZipArchive();
        if ($zip->open($filePath) !== true) {
            throw new \RuntimeException('Unable to open Excel (.xlsx) file.');
        }

        $sharedStrings = [];
        $sharedXml = $zip->getFromName('xl/sharedStrings.xml');
        if ($sharedXml !== false) {
            $sx = @simplexml_load_string($sharedXml);
            if ($sx !== false) {
                foreach ($sx->si as $si) {
                    if (isset($si->t)) {
                        $sharedStrings[] = (string) $si->t;
                    } else {
                        $text = '';
                        foreach ($si->r as $r) {
                            $text .= (string) ($r->t ?? '');
                        }
                        $sharedStrings[] = $text;
                    }
                }
            }
        }

        $sheetXml = $zip->getFromName('xl/worksheets/sheet1.xml');
        $zip->close();

        if ($sheetXml === false) {
            throw new \RuntimeException('Worksheet data not found in Excel file.');
        }

        $xml = @simplexml_load_string($sheetXml);
        if ($xml === false) {
            throw new \RuntimeException('Invalid Excel worksheet XML.');
        }

        $rows = [];
        foreach ($xml->sheetData->row as $rowNode) {
            $rowValues = [];
            $maxCol = -1;

            foreach ($rowNode->c as $cell) {
                $ref = (string) ($cell['r'] ?? '');
                $colIdx = $this->refToColIndex($ref);
                if ($colIdx < 0) {
                    $colIdx = count($rowValues);
                }
                if ($colIdx > $maxCol) {
                    $maxCol = $colIdx;
                }

                $type = (string) ($cell['t'] ?? '');
                $val = '';

                if ($type === 's') {
                    $idx = (int) ($cell->v ?? 0);
                    $val = $sharedStrings[$idx] ?? '';
                } elseif ($type === 'inlineStr') {
                    $val = (string) ($cell->is->t ?? '');
                } else {
                    $val = (string) ($cell->v ?? '');
                }

                $rowValues[$colIdx] = trim($val);
            }

            if ($maxCol >= 0) {
                $normalized = [];
                for ($i = 0; $i <= $maxCol; $i++) {
                    $normalized[] = $rowValues[$i] ?? '';
                }
                if (implode('', $normalized) !== '') {
                    $rows[] = $normalized;
                }
            }
        }

        return $rows;
    }

    private function refToColIndex(string $ref): int
    {
        if (! preg_match('/^([A-Za-z]+)/', $ref, $m)) {
            return -1;
        }
        $letters = strtoupper($m[1]);
        $index = 0;
        $len = strlen($letters);
        for ($i = 0; $i < $len; $i++) {
            $index = $index * 26 + (ord($letters[$i]) - 64);
        }

        return $index - 1;
    }
}
