<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Internship Management System — College Portal</title>
    @php
        $manifestPath = public_path('build/.vite/manifest.json');
        if (! file_exists($manifestPath)) {
            $manifestPath = public_path('build/manifest.json');
        }
        $manifest = file_exists($manifestPath) ? json_decode(file_get_contents($manifestPath), true) : null;
        $entry = $manifest['resources/js/App.jsx'] ?? null;
    @endphp
    @if ($entry)
        @foreach ($entry['css'] ?? [] as $cssFile)
            <link rel="stylesheet" href="{{ asset('build/' . $cssFile) }}">
        @endforeach
        <script type="module" src="{{ asset('build/' . $entry['file']) }}"></script>
    @else
        <script type="module" src="http://localhost:5173/@vite/client"></script>
        <script type="module" src="http://localhost:5173/resources/js/App.jsx"></script>
    @endif
</head>
<body class="bg-slate-50 text-slate-900 antialiased">
    <div id="root"></div>
</body>
</html>
