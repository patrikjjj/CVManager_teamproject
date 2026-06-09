import { Navigate } from "react-router-dom";
import { getCurrentUser } from "./authStore";

type RequireRoleProps = {
    role: string;
    children: React.ReactNode;
};

export function RequireRole({ role, children }: RequireRoleProps) {
    const user = getCurrentUser();

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    if (!user.roles?.includes(role)) {
        return <Navigate to="/" replace />;
    }

    return children;
}