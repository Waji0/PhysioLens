import { Link } from "react-router-dom";
import { Compass } from "lucide-react";

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4 text-center">
      <Compass className="w-16 h-16 text-gray-400 mb-4" />
      <h1 className="text-5xl font-bold text-gray-900">404</h1>
      <p className="text-xl font-semibold text-gray-800 mt-2">Page Not Found</p>
      <p className="text-gray-500 mt-2 max-w-md">
        The page you're looking for doesn't exist or has been moved.
      </p>
      <Link to="/" className="mt-6 text-blue-600 hover:underline text-sm">Back to home</Link>
    </div>
  );
}