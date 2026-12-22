<?php

namespace App\Services;

class SimplePdfExporter
{
    /**
     * Generate a clean A4 Landscape PDF table report without external libraries.
     */
    public function createTempPdf(string $title, string $subtitle, array $headers, array $rows): string
    {
        $tempPath = tempnam(sys_get_temp_dir(), 'ims_pdf_');
        $pdfPath = $tempPath.'.pdf';
        @rename($tempPath, $pdfPath);

        // A4 Landscape: 842 x 595 pt
        $pageWidth = 842;
        $pageHeight = 595;
        $marginX = 28;
        $usableWidth = $pageWidth - ($marginX * 2); // 786 pt

        $colCount = max(1, count($headers));
        $colWidth = $usableWidth / $colCount;
        $maxCharsPerCol = max(8, (int) floor($colWidth / 4.4));

        $rowsPerPage = 24;
        $chunks = empty($rows) ? [[]] : array_chunk($rows, $rowsPerPage);
        $totalPages = count($chunks);

        $pageContents = [];
        foreach ($chunks as $pageIndex => $chunk) {
            $stream = "BT\n";
            // Title
            $stream .= "/F2 13 Tf\n";
            $stream .= sprintf("1 0 0 1 %d %d Tm (%s) Tj\n", $marginX, $pageHeight - 36, $this->escapePdfText($title));

            // Subtitle & Date
            $stream .= "/F1 8.5 Tf\n";
            $metaLine = $subtitle.'   |   Page '.($pageIndex + 1)." of {$totalPages}";
            $stream .= sprintf("1 0 0 1 %d %d Tm (%s) Tj\n", $marginX, $pageHeight - 52, $this->escapePdfText($metaLine));
            $stream .= "ET\n";

            // Header bar
            $headerY = $pageHeight - 80;
            $stream .= "0.94 0.95 0.98 rg\n";
            $stream .= sprintf("%d %d %d 20 re f\n", $marginX, $headerY - 5, $usableWidth);
            $stream .= "0.15 0.18 0.25 rg\n";

            $stream .= "BT\n/F2 7.5 Tf\n";
            foreach (array_values($headers) as $cIdx => $hText) {
                $x = $marginX + ($cIdx * $colWidth) + 3;
                $clipped = $this->clip($hText, $maxCharsPerCol);
                $stream .= sprintf("1 0 0 1 %.1f %d Tm (%s) Tj\n", $x, $headerY + 2, $this->escapePdfText($clipped));
            }
            $stream .= "ET\n";

            // Table rows
            $y = $headerY - 22;
            foreach ($chunk as $rIdx => $row) {
                if ($rIdx % 2 === 1) {
                    $stream .= "0.98 0.98 0.99 rg\n";
                    $stream .= sprintf("%d %d %d 18 re f\n", $marginX, $y - 4, $usableWidth);
                }
                $stream .= "0.12 0.14 0.18 rg\n";
                $stream .= "BT\n/F1 7.2 Tf\n";
                foreach (array_values($row) as $cIdx => $cell) {
                    $x = $marginX + ($cIdx * $colWidth) + 3;
                    $clipped = $this->clip((string) ($cell ?? '—'), $maxCharsPerCol);
                    $stream .= sprintf("1 0 0 1 %.1f %d Tm (%s) Tj\n", $x, $y + 2, $this->escapePdfText($clipped));
                }
                $stream .= "ET\n";

                // Row separator line
                $stream .= "0.88 0.90 0.93 RG 0.4 w\n";
                $stream .= sprintf("%d %d m %d %d l S\n", $marginX, $y - 4, $marginX + $usableWidth, $y - 4);
                $y -= 19;
            }

            $pageContents[] = $stream;
        }

        $pdfBinary = $this->assemblePdf($pageWidth, $pageHeight, $pageContents);
        file_put_contents($pdfPath, $pdfBinary);

        return $pdfPath;
    }

    private function clip(string $text, int $max): string
    {
        $clean = preg_replace('/\s+/', ' ', trim($text)) ?? '';
        // Replace common UTF-8 arrow/dash characters with ASCII equivalents for Type1 Helvetica
        $clean = str_replace(['→', '—', '–', '•'], ['->', '-', '-', '*'], $clean);
        $clean = iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $clean) ?: $clean;
        if (strlen($clean) > $max) {
            return substr($clean, 0, max(1, $max - 2)).'..';
        }

        return $clean;
    }

    private function escapePdfText(string $text): string
    {
        $ascii = iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $text) ?: $text;

        return str_replace(['\\', '(', ')'], ['\\\\', '\\(', '\\)'], $ascii);
    }

    private function assemblePdf(int $w, int $h, array $pageStreams): string
    {
        $objects = [];
        $objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
        // 2 = Pages, 3 = Font Regular, 4 = Font Bold
        $objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
        $objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>';

        $nextId = 5;
        $pageIds = [];
        foreach ($pageStreams as $stream) {
            $pageId = $nextId++;
            $contentId = $nextId++;
            $pageIds[] = $pageId;

            $objects[$pageId] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {$w} {$h}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents {$contentId} 0 R >>";
            $len = strlen($stream);
            $objects[$contentId] = "<< /Length {$len} >>\nstream\n{$stream}\nendstream";
        }

        $kids = implode(' ', array_map(fn ($id) => "{$id} 0 R", $pageIds));
        $count = count($pageIds);
        $objects[2] = "<< /Type /Pages /Kids [{$kids}] /Count {$count} >>";

        ksort($objects);

        $pdf = "%PDF-1.4\n";
        $offsets = [0];
        foreach ($objects as $id => $body) {
            $offsets[$id] = strlen($pdf);
            $pdf .= "{$id} 0 obj\n{$body}\nendobj\n";
        }

        $xrefOffset = strlen($pdf);
        $totalObjs = count($objects) + 1;
        $pdf .= "xref\n0 {$totalObjs}\n0000000000 65535 f \n";
        for ($i = 1; $i < $totalObjs; $i++) {
            $pdf .= sprintf("%010d 00000 n \n", $offsets[$i]);
        }
        $pdf .= "trailer\n<< /Size {$totalObjs} /Root 1 0 R >>\nstartxref\n{$xrefOffset}\n%%EOF\n";

        return $pdf;
    }
}
