<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Internship Management System — College Portal</title>
    <?php
        $manifestPath = public_path('build/.vite/manifest.json');
        if (! file_exists($manifestPath)) {
            $manifestPath = public_path('build/manifest.json');
        }
        $manifest = file_exists($manifestPath) ? json_decode(file_get_contents($manifestPath), true) : null;
        $entry = $manifest['resources/js/App.jsx'] ?? null;
    ?>
    <?php if($entry): ?>
        <?php $__currentLoopData = $entry['css'] ?? []; $__env->addLoop($__currentLoopData); foreach($__currentLoopData as $cssFile): $__env->incrementLoopIndices(); $loop = $__env->getLastLoop(); ?>
            <link rel="stylesheet" href="<?php echo e(asset('build/' . $cssFile)); ?>">
        <?php endforeach; $__env->popLoop(); $loop = $__env->getLastLoop(); ?>
        <script type="module" src="<?php echo e(asset('build/' . $entry['file'])); ?>"></script>
    <?php else: ?>
        <script type="module" src="http://localhost:5173/<?php echo app('Illuminate\Foundation\Vite')(); ?>/client"></script>
        <script type="module" src="http://localhost:5173/resources/js/App.jsx"></script>
    <?php endif; ?>
</head>
<body class="bg-slate-50 text-slate-900 antialiased">
    <div id="root"></div>
</body>
</html>
<?php /**PATH D:\Internship_Management_System\resources\views/app.blade.php ENDPATH**/ ?>