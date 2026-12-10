import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useState } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Button, Input, Label } from "@/components/ui";
import { authApi, canRoleAccessPath, roleHome } from "@/api/auth";
import { useAppDispatch } from "@/store";
import { setCredentials, setAccessToken } from "@/store/authSlice";
import { saveRefreshToken } from "@/lib/tokenStorage";
import { toast } from "sonner";

const loginSchema = z.object({
  email: z.string().email("Invalid email"),
  password: z.string().min(1, "Password is required"),
});
type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  
  // FYP Specific States
  const [pendingApproval, setPendingApproval] = useState(false);
  const [rejectionReason, setRejectionReason] = useState<string | null>(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [generalError, setGeneralError] = useState<string | null>(null);

  const handleResendVerification = async () => {
    if (!unverifiedEmail || resending) return;
    setResending(true);
    try {
      const res = await authApi.resendVerification(unverifiedEmail);
      toast.success(res.message);
    } catch {
      toast.error("Failed to resend verification email.");
    } finally {
      setResending(false);
    }
  };

  const onSubmit = async (data: LoginForm) => {
    setPendingApproval(false);
    setRejectionReason(null);
    setUnverifiedEmail(null);
    setGeneralError(null);

    try {
      // 1. Login to get tokens
      const tokens = await authApi.login(data);
      saveRefreshToken(tokens.refresh_token);
      dispatch(setAccessToken(tokens.access_token));

      // 2. Fetch user profile
      queryClient.clear();
      const user = await authApi.me();
      dispatch(setCredentials({ user, accessToken: tokens.access_token }));

      toast.success(`Welcome back, ${user.full_name}!`);
      
      // 3. Redirect to requested path only if permitted for this role, otherwise role home
      const requestedPath = (
        location.state as { from?: { pathname?: string } } | null
      )?.from?.pathname;
      const destination = canRoleAccessPath(user.role, requestedPath)
        ? requestedPath!
        : roleHome(user.role);
      navigate(destination, { replace: true });

    } catch (err: unknown) {
      const detail =
        (err as { response?: { data?: { detail?: string } } })?.response?.data
          ?.detail || "Login failed";
      
      if (typeof detail === "string") {
        if (detail.includes("pending admin approval")) {
          setPendingApproval(true);
        } else if (detail.includes("Account rejected:")) {
          setRejectionReason(detail.replace("Account rejected:", "").trim());
        } else if (detail.includes("Email not verified")) {
          setUnverifiedEmail(data.email);
          setGeneralError("Please verify your email before logging in.");
        } else {
          setGeneralError(detail);
        }
      } else {
        setGeneralError("Incorrect email or password.");
      }
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md space-y-6 bg-white p-8 rounded-xl shadow-sm border border-gray-100">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900">Welcome Back</h1>
          <p className="text-sm text-gray-500 mt-1">Log in to your Physio Platform</p>
        </div>

        {/* FYP Specific Banners */}
        {pendingApproval && (
          <div className="p-3 bg-yellow-50 border border-yellow-200 text-yellow-800 text-sm rounded-md">
            Your account is currently <b>pending admin approval</b>. You will receive an email once approved.
          </div>
        )}
        {rejectionReason && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-sm rounded-md">
            <b>Registration Rejected:</b> {rejectionReason}
          </div>
        )}
        {generalError && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-sm rounded-md space-y-2">
            <p>{generalError}</p>
            {unverifiedEmail && (
              <button
                type="button"
                onClick={handleResendVerification}
                disabled={resending}
                className="text-xs font-semibold text-blue-700 hover:underline disabled:opacity-50"
              >
                {resending ? "Sending verification email..." : "Resend verification email"}
              </button>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" {...register("email")} />
            {errors.email && <p className="text-xs text-red-500">{errors.email.message}</p>}
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              <Link to="/forgot-password" className="text-xs text-blue-600 hover:underline">
                Forgot password?
              </Link>
            </div>
            <Input id="password" type="password" {...register("password")} />
            {errors.password && <p className="text-xs text-red-500">{errors.password.message}</p>}
          </div>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? "Logging in..." : "Log In"}
          </Button>
        </form>

        <div className="text-center text-sm space-y-2">
          <p className="text-gray-600">New here?</p>
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" asChild>
              <Link to="/register/patient">Sign up as Patient</Link>
            </Button>
            <Button variant="outline" className="flex-1" asChild>
              <Link to="/register/professional">Sign up as Pro</Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}