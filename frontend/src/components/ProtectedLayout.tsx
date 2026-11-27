import { Outlet } from "react-router-dom";
import AppHeader from "./AppHeader";

export default function ProtectedLayout() {
  return (
    <div className="min-h-screen bg-gray-50">
      <AppHeader />
      <Outlet />
    </div>
  );
}