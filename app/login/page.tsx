"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { Logo } from "@/components/ui/logo";
import { useRouter, useSearchParams } from "next/navigation";
import { useUserAuth } from "@/components/auth/user-auth-context";

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#1B242B] flex items-center justify-center text-white">Loading...</div>}>
      <LoginContent />
    </Suspense>
  );
}

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectUrl = searchParams.get("redirect") || "/";

  const { user, isLoading: isCheckingSession, login } = useUserAuth();
  const [mobileNumber, setMobileNumber] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  React.useEffect(() => {
    if (user) {
      router.replace(redirectUrl);
    }
  }, [user, router, redirectUrl]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setError("");

    const cleanPhone = mobileNumber.replace(/\D/g, "");
    if (cleanPhone.length < 10 || cleanPhone.length > 15) {
      setError("Please enter a valid 10 to 15-digit mobile number");
      return;
    }
    if (!password) {
      setError("Password is required");
      return;
    }

    setIsLoading(true);
    const result = await login({
      mobileNumber: cleanPhone,
      password,
    });
    setIsLoading(false);

    if (result.success) {
      router.replace(redirectUrl);
    } else {
      setError(result.error || "Invalid mobile number or password");
    }
  };

  return (
    <div className="min-h-screen bg-[#1B242B] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#232F38] border border-[#374957] rounded-2xl p-8 space-y-6 shadow-2xl">
        {/* Header with Logo */}
        <div className="text-center space-y-3">
          <div className="flex justify-center">
            <Logo variant="full" size="lg" />
          </div>
          <h1 className="text-xl font-bold text-white tracking-tight">Customer Portal</h1>
          <p className="text-xs text-neutral-300">
            Sign in with your mobile number to view orders and manage your account
          </p>
        </div>

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div role="alert" className="p-3 bg-red-950/60 border border-red-800/50 rounded-xl text-xs text-red-300 text-center">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="login-page-mobile"
              className="text-xs font-bold uppercase tracking-wider text-neutral-300 block mb-1.5"
            >
              Mobile Number
            </label>
            <input
              id="login-page-mobile"
              type="tel"
              autoComplete="tel"
              disabled={isLoading}
              value={mobileNumber}
              onChange={(e) => setMobileNumber(e.target.value)}
              placeholder="e.g. 9876543210"
              className="w-full bg-[#1B242B] border border-[#374957] rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-[#CFC27E] transition placeholder-neutral-500"
              required
            />
          </div>

          <div>
            <label
              htmlFor="login-page-password"
              className="text-xs font-bold uppercase tracking-wider text-neutral-300 block mb-1.5"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="login-page-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                disabled={isLoading}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-[#1B242B] border border-[#374957] rounded-xl px-4 py-3 pr-11 text-xs text-white focus:outline-none focus:border-[#CFC27E] transition placeholder-neutral-500"
                required
              />
              <button
                type="button"
                tabIndex={-1}
                disabled={isLoading}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-[#CFC27E] transition cursor-pointer p-1 disabled:opacity-50"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                  </svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isCheckingSession || isLoading}
            className="w-full py-3.5 bg-[#CFC27E] text-black font-black text-xs uppercase tracking-wider rounded-xl hover:bg-[#BFB06A] transition disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-[#CFC27E] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1B242B] active:scale-[0.98] cursor-pointer shadow-lg shadow-[#CFC27E]/10"
          >
            {isCheckingSession ? "Checking session..." : isLoading ? "Authenticating..." : "Sign In to Account"}
          </button>
        </form>

        {/* Footer */}
        <div className="pt-4 border-t border-[#374957] text-center space-y-2.5">
          <p className="text-xs text-neutral-400">
            Don&apos;t have an account?{" "}
            <Link
              href={`/register${redirectUrl !== "/" ? `?redirect=${encodeURIComponent(redirectUrl)}` : ""}`}
              className="text-[#CFC27E] font-bold hover:underline"
            >
              Register now
            </Link>
          </p>
          <div>
            <Link href="/" className="text-xs text-neutral-400 hover:text-[#CFC27E] transition">
              ← Back to Storefront
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}