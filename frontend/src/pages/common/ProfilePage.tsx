import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import {
  ArrowLeft,
  BadgeCheck,
  BriefcaseMedical,
  Flame,
  HeartPulse,
  KeyRound,
  Loader2,
  Plus,
  Save,
  ShieldCheck,
  Stethoscope,
  User,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { authApi, roleHome } from "@/api/auth";
import { useAppDispatch } from "@/store";
import { updateUser } from "@/store/authSlice";
import { Button, Input, Label } from "@/components/ui";
import type { UserProfileRead, UserProfileUpdate, UserRole } from "@/types/auth";

const ROLE_META: Record<
  UserRole,
  {
    title: string;
    gradient: string;
    icon: typeof User;
  }
> = {
  PATIENT: {
    title: "Patient",
    gradient: "from-blue-600 via-blue-600 to-cyan-500",
    icon: User,
  },
  PHYSIOTHERAPIST: {
    title: "Physiotherapist",
    gradient: "from-emerald-600 via-teal-600 to-cyan-500",
    icon: HeartPulse,
  },
  ORTHOPEDIC_DOCTOR: {
    title: "Orthopedic Doctor",
    gradient: "from-indigo-600 via-violet-600 to-purple-600",
    icon: Stethoscope,
  },
  ADMIN: {
    title: "System Admin",
    gradient: "from-slate-800 via-slate-900 to-slate-800",
    icon: ShieldCheck,
  },
};

function getInitials(name?: string) {
  if (!name) return "U";
  const parts = name.trim().split(/\s+/);
  return (parts[0]?.[0] ?? "U").toUpperCase() + (parts[1]?.[0] ?? "").toUpperCase();
}

function extractApiError(err: unknown, fallback: string): string {
  const detail = (err as { response?: { data?: { detail?: string | Array<{ msg?: string }> } } })
    ?.response?.data?.detail;
  if (typeof detail === "string" && detail) return detail;
  if (Array.isArray(detail) && detail[0]?.msg) return detail[0].msg;
  return fallback;
}

export default function ProfilePage() {
  const { data: profile, isLoading, isError } = useQuery<UserProfileRead>({
    queryKey: ["myProfile"],
    queryFn: authApi.getProfile,
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl p-10 text-center text-gray-500 dark:text-slate-400">
        Loading your profile...
      </div>
    );
  }

  if (isError || !profile) {
    return (
      <div className="mx-auto max-w-5xl p-10 text-center text-red-600 dark:text-red-400">
        Unable to load your profile. Please try refreshing the page.
      </div>
    );
  }

  return <ProfileContent key={profile.id} profile={profile} />;
}

function ProfileContent({ profile }: { profile: UserProfileRead }) {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();

  // Personal fields
  const [fullName, setFullName] = useState(profile.full_name || "");
  const [mobile, setMobile] = useState(profile.mobile || "");
  const [dob, setDob] = useState(profile.dob ? String(profile.dob).slice(0, 10) : "");
  const [gender, setGender] = useState(profile.gender || "");
  const [address, setAddress] = useState(profile.address || "");

  // Patient fields
  const [emergencyContact, setEmergencyContact] = useState(
    profile.patient_profile?.emergency_contact || ""
  );
  const [medicalHistory, setMedicalHistory] = useState<string[]>(
    profile.patient_profile?.medical_history || []
  );
  const [newCondition, setNewCondition] = useState("");

  // Clinician fields
  const [specialization, setSpecialization] = useState(
    profile.physio_profile?.specialization || profile.doctor_profile?.specialization || ""
  );
  const [experienceYears, setExperienceYears] = useState(
    profile.physio_profile?.experience_years ?? 0
  );
  const [isAcceptingPatients, setIsAcceptingPatients] = useState(
    profile.physio_profile?.is_accepting_patients ?? true
  );
  const [hospitalAffiliation, setHospitalAffiliation] = useState(
    profile.doctor_profile?.hospital_affiliation || ""
  );

  // Password form
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const updateProfileMutation = useMutation({
    mutationFn: (payload: UserProfileUpdate) => authApi.updateProfile(payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(["myProfile"], updated);
      dispatch(
        updateUser({
          id: updated.id,
          email: updated.email,
          full_name: updated.full_name,
          role: updated.role,
          is_active: updated.is_active,
          is_email_verified: updated.is_email_verified,
          approval_status: updated.approval_status,
          mfa_enabled: updated.mfa_enabled,
          mobile: updated.mobile,
          address: updated.address,
          dob: updated.dob,
          gender: updated.gender,
          last_login_at: updated.last_login_at,
        })
      );
      toast.success("Profile updated successfully.");
    },
    onError: (err) => {
      toast.error(extractApiError(err, "Failed to update profile."));
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: authApi.changePassword,
    onSuccess: (res) => {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success(res.message || "Password updated successfully.");
    },
    onError: (err) => {
      toast.error(extractApiError(err, "Failed to update password."));
    },
  });

  const handleAddCondition = () => {
    const trimmed = newCondition.trim();
    if (!trimmed) return;
    if (medicalHistory.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      setNewCondition("");
      return;
    }
    setMedicalHistory((prev) => [...prev, trimmed]);
    setNewCondition("");
  };

  const handleRemoveCondition = (idx: number) => {
    setMedicalHistory((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleProfileSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanedName = fullName.trim();
    if (!cleanedName) {
      toast.error("Full name is required.");
      return;
    }

    const payload: UserProfileUpdate = {
      full_name: cleanedName,
      mobile: mobile.trim() || null,
      address: address.trim() || null,
      dob: dob || null,
      gender: gender || null,
    };

    if (profile.role === "PATIENT") {
      payload.emergency_contact = emergencyContact.trim() || null;
      payload.medical_history = medicalHistory;
    } else if (profile.role === "PHYSIOTHERAPIST") {
      if (!specialization.trim()) {
        toast.error("Specialization is required.");
        return;
      }
      payload.specialization = specialization.trim();
      payload.experience_years = Math.max(0, Number(experienceYears) || 0);
      payload.is_accepting_patients = isAcceptingPatients;
    } else if (profile.role === "ORTHOPEDIC_DOCTOR") {
      if (!specialization.trim()) {
        toast.error("Specialization is required.");
        return;
      }
      payload.specialization = specialization.trim();
      payload.hospital_affiliation = hospitalAffiliation.trim() || null;
    }

    updateProfileMutation.mutate(payload);
  };

  const handlePasswordSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!currentPassword) {
      toast.error("Please enter your current password.");
      return;
    }
    if (newPassword.length < 8) {
      toast.error("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("New password and confirmation do not match.");
      return;
    }
    changePasswordMutation.mutate({
      current_password: currentPassword,
      new_password: newPassword,
    });
  };

  const meta = ROLE_META[profile.role];
  const RoleIcon = meta.icon;
  const displayName =
    profile.role === "ORTHOPEDIC_DOCTOR"
      ? `Dr. ${profile.full_name}`
      : profile.full_name;

  return (
    <div className="mx-auto max-w-5xl p-6 md:p-10 space-y-8">
      {/* Back link */}
      <div>
        <Link
          to={roleHome(profile.role)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </Link>
      </div>

      {/* Hero Summary Card */}
      <section
        className={`rounded-2xl bg-gradient-to-r ${meta.gradient} text-white p-6 md:p-8 shadow-lg`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-white/20 border border-white/25 backdrop-blur-sm flex items-center justify-center text-2xl font-bold shrink-0">
              {getInitials(profile.full_name)}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
                  {displayName}
                </h1>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white/20 border border-white/25">
                  <RoleIcon className="w-3.5 h-3.5" />
                  {meta.title}
                </span>
              </div>
              <p className="text-sm text-white/85">{profile.email}</p>
              <div className="flex flex-wrap items-center gap-3 text-xs text-white/80 pt-0.5">
                {profile.is_email_verified && (
                  <span className="inline-flex items-center gap-1">
                    <BadgeCheck className="w-3.5 h-3.5 text-emerald-300" />
                    Verified Account
                  </span>
                )}
                {profile.joined_at && (
                  <span>
                    Member since {format(parseISO(profile.joined_at), "MMM dd, yyyy")}
                  </span>
                )}
              </div>
            </div>
          </div>

          {profile.role === "PATIENT" && profile.patient_profile && (
            <div className="flex items-center gap-3 shrink-0">
              <div className="px-4 py-2.5 rounded-xl bg-white/15 border border-white/20 text-center">
                <p className="text-[11px] uppercase tracking-wide text-white/80 flex items-center justify-center gap-1">
                  <Flame className="w-3.5 h-3.5 text-amber-300" />
                  Streak
                </p>
                <p className="text-xl font-bold">
                  {profile.patient_profile.current_streak}d
                </p>
              </div>
              <div className="px-4 py-2.5 rounded-xl bg-white/15 border border-white/20 text-center">
                <p className="text-[11px] uppercase tracking-wide text-white/80">
                  Best
                </p>
                <p className="text-xl font-bold">
                  {profile.patient_profile.longest_streak}d
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Main Profile Form */}
      <form
        onSubmit={handleProfileSubmit}
        className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800 shadow-sm p-6 md:p-8 space-y-8"
      >
        {/* Personal Information */}
        <div className="space-y-5">
          <div>
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white flex items-center gap-2">
              <User className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              Personal Information
            </h2>
            <p className="text-sm text-gray-500 dark:text-slate-400 mt-0.5">
              Update your contact details and personal profile information.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <Label htmlFor="profile-full-name">Full Name</Label>
              <Input
                id="profile-full-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                placeholder="Enter your full name"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="profile-email">Email Address (Verified)</Label>
              <Input
                id="profile-email"
                value={profile.email}
                disabled
                readOnly
                className="bg-gray-100 dark:bg-slate-800/70 text-gray-500 dark:text-slate-400 cursor-not-allowed"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="profile-mobile">Mobile Number</Label>
              <Input
                id="profile-mobile"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="+92 300 0000000"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="profile-dob">Date of Birth</Label>
              <Input
                id="profile-dob"
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="profile-gender">Gender</Label>
              <select
                id="profile-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="flex h-10 w-full rounded-md border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-gray-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Select gender...</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="profile-address">Address</Label>
              <textarea
                id="profile-address"
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street address, city"
                className="flex w-full rounded-md border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-gray-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>

        {/* Role-Specific Details: PATIENT */}
        {profile.role === "PATIENT" && profile.patient_profile && (
          <div className="pt-6 border-t border-gray-200 dark:border-slate-800 space-y-5">
            <div>
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <BriefcaseMedical className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                Health &amp; Emergency Details
              </h2>
              <p className="text-sm text-gray-500 dark:text-slate-400 mt-0.5">
                Helps your physiotherapist and orthopedic doctor tailor your
                rehabilitation plan safely.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="profile-emergency">Emergency Contact</Label>
                <Input
                  id="profile-emergency"
                  value={emergencyContact}
                  onChange={(e) => setEmergencyContact(e.target.value)}
                  placeholder="Name & phone number (e.g., Ali Khan - 0300-1234567)"
                />
              </div>

              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="profile-condition">Medical History / Conditions</Label>
                <div className="flex gap-2">
                  <Input
                    id="profile-condition"
                    value={newCondition}
                    onChange={(e) => setNewCondition(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddCondition();
                      }
                    }}
                    placeholder="e.g., ACL Reconstruction, Knee Osteoarthritis"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleAddCondition}
                    className="shrink-0 gap-1"
                  >
                    <Plus className="w-4 h-4" /> Add
                  </Button>
                </div>

                {medicalHistory.length > 0 ? (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {medicalHistory.map((item, idx) => (
                      <span
                        key={`${item}-${idx}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-500/30"
                      >
                        {item}
                        <button
                          type="button"
                          onClick={() => handleRemoveCondition(idx)}
                          aria-label={`Remove ${item}`}
                          className="hover:text-red-600 dark:hover:text-red-400"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-gray-400 dark:text-slate-500">
                    No conditions added yet.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Role-Specific Details: PHYSIOTHERAPIST */}
        {profile.role === "PHYSIOTHERAPIST" && profile.physio_profile && (
          <div className="pt-6 border-t border-gray-200 dark:border-slate-800 space-y-5">
            <div>
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <HeartPulse className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                Physiotherapist Practice Details
              </h2>
              <p className="text-sm text-gray-500 dark:text-slate-400 mt-0.5">
                Control how patients see your practice in the directory.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <Label htmlFor="physio-license">License Number (Verified)</Label>
                <Input
                  id="physio-license"
                  value={profile.physio_profile.license_number}
                  disabled
                  readOnly
                  className="bg-gray-100 dark:bg-slate-800/70 text-gray-500 dark:text-slate-400 cursor-not-allowed"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="physio-spec">Specialization</Label>
                <Input
                  id="physio-spec"
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                  required
                  placeholder="e.g., Orthopedic & Sports Rehabilitation"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="physio-exp">Experience (Years)</Label>
                <Input
                  id="physio-exp"
                  type="number"
                  min={0}
                  max={80}
                  value={experienceYears}
                  onChange={(e) => setExperienceYears(Number(e.target.value))}
                />
              </div>

              <div className="space-y-1.5 flex flex-col justify-end">
                <div className="flex items-center justify-between p-3 rounded-lg border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800/60">
                  <div>
                    <p className="text-sm font-medium text-gray-900 dark:text-slate-100">
                      Accepting New Patients
                    </p>
                    <p className="text-xs text-gray-500 dark:text-slate-400">
                      {isAcceptingPatients
                        ? "Patients can send you coaching requests"
                        : "Paused — hidden from new coaching requests"}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isAcceptingPatients}
                    onClick={() => setIsAcceptingPatients((v) => !v)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                      isAcceptingPatients
                        ? "bg-emerald-600"
                        : "bg-gray-300 dark:bg-slate-600"
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                        isAcceptingPatients ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Role-Specific Details: ORTHOPEDIC DOCTOR */}
        {profile.role === "ORTHOPEDIC_DOCTOR" && profile.doctor_profile && (
          <div className="pt-6 border-t border-gray-200 dark:border-slate-800 space-y-5">
            <div>
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <Stethoscope className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                Clinical Credentials &amp; Affiliation
              </h2>
              <p className="text-sm text-gray-500 dark:text-slate-400 mt-0.5">
                Maintain your clinical specialization and hospital details.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <Label htmlFor="doctor-license">Medical License Number (Verified)</Label>
                <Input
                  id="doctor-license"
                  value={profile.doctor_profile.license_number}
                  disabled
                  readOnly
                  className="bg-gray-100 dark:bg-slate-800/70 text-gray-500 dark:text-slate-400 cursor-not-allowed"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="doctor-spec">Specialization</Label>
                <Input
                  id="doctor-spec"
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                  required
                  placeholder="e.g., Orthopedic Surgery & Joint Reconstruction"
                />
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="doctor-hospital">Hospital / Clinic Affiliation</Label>
                <Input
                  id="doctor-hospital"
                  value={hospitalAffiliation}
                  onChange={(e) => setHospitalAffiliation(e.target.value)}
                  placeholder="Hospital or orthopedic center name"
                />
              </div>
            </div>
          </div>
        )}

        {/* Submit Row */}
        <div className="pt-4 border-t border-gray-200 dark:border-slate-800 flex items-center justify-end gap-3">
          <Button
            type="submit"
            disabled={updateProfileMutation.isPending}
            className="gap-2"
          >
            {updateProfileMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            {updateProfileMutation.isPending ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </form>

      {/* Change Password Section */}
      <form
        onSubmit={handlePasswordSubmit}
        className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800 shadow-sm p-6 md:p-8 space-y-5"
      >
        <div>
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            Change Password
          </h2>
          <p className="text-sm text-gray-500 dark:text-slate-400 mt-0.5">
            Choose a strong password with at least 8 characters.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="space-y-1.5">
            <Label htmlFor="current-password">Current Password</Label>
            <Input
              id="current-password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="new-password">New Password</Label>
            <Input
              id="new-password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              minLength={8}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="confirm-password">Confirm New Password</Label>
            <Input
              id="confirm-password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              minLength={8}
              required
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <Button
            type="submit"
            variant="outline"
            disabled={changePasswordMutation.isPending}
            className="gap-2"
          >
            {changePasswordMutation.isPending && (
              <Loader2 className="w-4 h-4 animate-spin" />
            )}
            Update Password
          </Button>
        </div>
      </form>
    </div>
  );
}
