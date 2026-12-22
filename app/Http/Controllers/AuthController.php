<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;

class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::whereRaw('LOWER(email) = ?', [strtolower($credentials['email'])])->first();

        if (! $user || ! Hash::check($credentials['password'], $user->password)) {
            return response()->json([
                'message' => 'Invalid email or password.',
            ], 401);
        }

        $token = $user->createToken('auth-token')->plainTextToken;

        ActivityLog::record($user->id, 'user_login', "{$user->name} ({$user->role}) signed in.");

        return response()->json([
            'user' => $user->toFrontendArray(),
            'token' => $token,
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user) {
            $user->currentAccessToken()?->delete();
            ActivityLog::record($user->id, 'user_logout', "{$user->name} ({$user->role}) signed out.");
        }

        return response()->json([
            'message' => 'Logged out successfully.',
        ]);
    }

    public function user(Request $request): JsonResponse
    {
        return response()->json([
            'user' => $request->user()->toFrontendArray(),
        ]);
    }

    public function changePassword(Request $request): JsonResponse
    {
        $input = [
            'current_password' => $request->input('current_password', $request->input('currentPassword')),
            'password' => $request->input('password', $request->input('newPassword')),
            'password_confirmation' => $request->input('password_confirmation', $request->input('confirmPassword')),
        ];

        $validated = validator($input, [
            'current_password' => ['required', 'string'],
            'password' => ['required', 'confirmed', Password::min(8)->letters()->numbers()],
        ])->validate();

        $user = $request->user();

        if (! Hash::check($validated['current_password'], $user->password)) {
            return response()->json([
                'message' => 'The current password you entered is incorrect.',
                'errors' => ['current_password' => ['The current password you entered is incorrect.']],
            ], 422);
        }

        if (Hash::check($validated['password'], $user->password)) {
            return response()->json([
                'message' => 'New password must be different from your current password.',
                'errors' => ['password' => ['New password must be different from your current password.']],
            ], 422);
        }

        $user->update([
            'password' => Hash::make($validated['password']),
            'must_change_password' => false,
        ]);

        ActivityLog::record($user->id, 'password_changed', "{$user->name} changed their account password.");

        return response()->json([
            'message' => 'Password updated successfully.',
        ]);
    }

    public function forgotPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
        ]);

        $email = strtolower(trim($validated['email']));
        $user = User::whereRaw('LOWER(email) = ?', [$email])->first();

        $devResetToken = null;

        if ($user) {
            $plainToken = Str::random(64);
            DB::table('password_reset_tokens')->updateOrInsert(
                ['email' => $user->email],
                [
                    'token' => Hash::make($plainToken),
                    'created_at' => now(),
                ]
            );

            $resetUrl = rtrim((string) env('FRONTEND_URL', 'http://localhost:5173'), '/')
                .'/reset-password?email='.urlencode($user->email).'&token='.urlencode($plainToken);

            Log::info('Password reset requested', [
                'user_id' => $user->id,
                'email' => $user->email,
                'reset_url' => $resetUrl,
            ]);

            ActivityLog::record($user->id, 'password_reset_requested', 'Generated password reset token.');

            if (app()->environment(['local', 'testing'])) {
                $devResetToken = $plainToken;
            }
        }

        return response()->json([
            'message' => 'If an account with that email exists, password reset instructions have been generated.',
            ...($devResetToken ? ['devResetToken' => $devResetToken] : []),
        ]);
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $input = [
            'email' => $request->input('email'),
            'token' => $request->input('token'),
            'password' => $request->input('password'),
            'password_confirmation' => $request->input('password_confirmation', $request->input('confirmPassword')),
        ];

        $validated = validator($input, [
            'email' => ['required', 'email'],
            'token' => ['required', 'string'],
            'password' => ['required', 'confirmed', Password::min(8)->letters()->numbers()],
        ])->validate();

        $email = strtolower(trim($validated['email']));
        $user = User::whereRaw('LOWER(email) = ?', [$email])->first();

        if (! $user) {
            return response()->json([
                'message' => 'Invalid or expired password reset token.',
            ], 422);
        }

        $record = DB::table('password_reset_tokens')
            ->where('email', $user->email)
            ->first();

        if (! $record || ! Hash::check($validated['token'], $record->token)) {
            return response()->json([
                'message' => 'Invalid or expired password reset token.',
            ], 422);
        }

        $createdAt = Carbon::parse($record->created_at);
        if ($createdAt->lt(now()->subMinutes(60))) {
            DB::table('password_reset_tokens')->where('email', $user->email)->delete();
            return response()->json([
                'message' => 'This password reset token has expired. Please request a new one.',
            ], 422);
        }

        DB::transaction(function () use ($user, $validated) {
            $user->update([
                'password' => Hash::make($validated['password']),
            ]);

            // Enforce one-time token use and invalidate existing tokens
            DB::table('password_reset_tokens')->where('email', $user->email)->delete();
            $user->tokens()->delete();

            ActivityLog::record($user->id, 'password_reset_completed', 'Password reset completed via reset token.');
        });

        return response()->json([
            'message' => 'Your password has been reset. You can now sign in with your new password.',
        ]);
    }
}
