import { Link } from "react-router-dom";
import { ShieldAlert } from "lucide-react";

export default function ForbiddenPage() {
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4 text-center">
      <ShieldAlert className="w-16 h-16 text-red-500 mb-4" />
      <h1 className="text-5xl font-bold text-gray-900">403</h1>
      <p className="text-xl font-semibold text-gray-800 mt-2">Access Forbidden</p>
      <p className="text-gray-500 mt-2 max-w-md">
        Your role does not have permission to view this page. This attempt has been logged.
      </p>
      <Link to="/" className="mt-6 text-blue-600 hover:underline text-sm">
        Back to my dashboard
      </Link>
    </div>
  );
}