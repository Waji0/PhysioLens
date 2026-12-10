import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button, Input, Label } from "@/components/ui";
import { authApi } from "@/api/auth";
import { toast } from "sonner";

const schema = z.object({
  full_name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
  role: z.enum(["PHYSIOTHERAPIST", "ORTHOPEDIC_DOCTOR"]),
  license_number: z.string().min(1, "License number is required"),
  specialization: z.string().min(1, "Specialization is required"),
  hospital_affiliation: z.string().optional(),
});
type Form = z.infer<typeof schema>;

export default function RegisterProfessionalPage() {
  const { register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: { role: "PHYSIOTHERAPIST" }
  });
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  
  const selectedRole = watch("role");

  const onSubmit = async (data: Form) => {
    setError(null);
    try {
      if (data.role === "PHYSIOTHERAPIST") {
        await authApi.registerPhysio(data);
      } else {
        await authApi.registerDoctor(data);
      }
      toast.success("Registration submitted! Please verify your email. Your account will then be reviewed by an Admin.");
      navigate("/login");
    } catch (err: any) {
      const detail = err.response?.data?.detail;
      const msg =
        typeof detail === "string"
          ? detail
          : Array.isArray(detail)
            ? detail.map((d: any) => d.msg || String(d)).join("; ")
            : "Registration failed";
      setError(msg);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4 py-8">
      <div className="w-full max-w-md space-y-6 bg-white p-8 rounded-xl shadow-sm border border-gray-100">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900">Healthcare Professional</h1>
          <p className="text-sm text-gray-500 mt-1">Join our network of experts</p>
        </div>

        {error && <div className="p-3 bg-red-50 text-red-800 text-sm rounded-md">{error}</div>}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1">
            <Label>I am a...</Label>
            <div className="flex gap-4 p-2 border rounded-md">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="radio" value="PHYSIOTHERAPIST" {...register("role")} />
                Physiotherapist
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="radio" value="ORTHOPEDIC_DOCTOR" {...register("role")} />
                Orthopedic Doctor
              </label>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Full Name</Label>
              <Input {...register("full_name")} />
              {errors.full_name && <p className="text-xs text-red-500">{errors.full_name.message}</p>}
            </div>
            <div className="space-y-1">
              <Label>Email</Label>
              <Input type="email" {...register("email")} />
              {errors.email && <p className="text-xs text-red-500">{errors.email.message}</p>}
            </div>
          </div>

          <div className="space-y-1">
            <Label>Password</Label>
            <Input type="password" {...register("password")} />
            {errors.password && <p className="text-xs text-red-500">{errors.password.message}</p>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>License Number</Label>
              <Input {...register("license_number")} />
              {errors.license_number && <p className="text-xs text-red-500">{errors.license_number.message}</p>}
            </div>
            <div className="space-y-1">
              <Label>Specialization</Label>
              <Input {...register("specialization")} />
              {errors.specialization && <p className="text-xs text-red-500">{errors.specialization.message}</p>}
            </div>
          </div>

          {selectedRole === "ORTHOPEDIC_DOCTOR" && (
            <div className="space-y-1">
              <Label>Hospital Affiliation (Optional)</Label>
              <Input {...register("hospital_affiliation")} />
            </div>
          )}

          <div className="p-3 bg-blue-50 border border-blue-100 text-blue-800 text-xs rounded-md">
            Note: Your account requires Admin approval of your credentials before you can access patient data.
          </div>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? "Submitting..." : "Submit for Approval"}
          </Button>
        </form>

        <p className="text-center text-sm text-gray-600">
          Already have an account? <Link to="/login" className="text-blue-600 hover:underline">Log in</Link>
        </p>
      </div>
    </div>
  );
}