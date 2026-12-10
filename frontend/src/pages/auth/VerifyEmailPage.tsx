import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { authApi } from "@/api/auth";
import { Button } from "@/components/ui";

export default function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get("token");
  const [status, setStatus] = useState<"loading" | "success" | "error">(
    token ? "loading" : "error"
  );
  const [message, setMessage] = useState(
    token ? "Verifying your email..." : "Missing verification token."
  );
  const attemptedRef = useRef(false);

  useEffect(() => {
    if (!token || attemptedRef.current) return;
    attemptedRef.current = true;

    authApi
      .verifyEmail(token)
      .then((res) => {
        setStatus("success");
        setMessage(res.message || "Email verified successfully.");
      })
      .catch((err: any) => {
        setStatus("error");
        const detail = err?.response?.data?.detail;
        setMessage(
          typeof detail === "string"
            ? detail
            : "Verification link is invalid or expired."
        );
      });
  }, [token]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md bg-white p-8 rounded-xl shadow-sm border border-gray-100 text-center space-y-4">
        {status === "loading" && (
          <>
            <Loader2 className="w-10 h-10 text-emerald-600 animate-spin mx-auto" />
            <h1 className="text-xl font-bold text-gray-900">Verifying Email</h1>
            <p className="text-sm text-gray-500">{message}</p>
          </>
        )}

        {status === "success" && (
          <>
            <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
            <h1 className="text-xl font-bold text-gray-900">Email Verified</h1>
            <p className="text-sm text-gray-600">{message}</p>
            <Button asChild className="w-full">
              <Link to="/login">Go to Login</Link>
            </Button>
          </>
        )}

        {status === "error" && (
          <>
            <XCircle className="w-12 h-12 text-red-500 mx-auto" />
            <h1 className="text-xl font-bold text-gray-900">Verification Failed</h1>
            <p className="text-sm text-gray-600">{message}</p>
            <Button asChild variant="outline" className="w-full">
              <Link to="/login">Back to Login</Link>
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
