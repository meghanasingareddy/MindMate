import { useEffect, useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Bell, Check, Download, Goal, Lock, LogOut, Mail, ShieldCheck, Trash2, User } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useAuth } from "@/hooks/useAuth";
import { useFirebaseAuth } from "@/hooks/useFirebaseAuth";

const GoogleIcon = () => (
  <svg viewBox="0 0 24 24" className="mr-2 h-4 w-4" aria-hidden="true">
    <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
    <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
    <path fill="#EA4335" d="M12 4.75c1.76 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75z" />
  </svg>
);
import {
  exportAllData,
  newId,
  wipeAllData,
  type CommunicationStyle,
  type ProfileSettings as Profile,
  type Region,
} from "@/lib/storage";

interface ProfileSettingsProps {
  profile: Profile;
  onUpdateProfile: (patch: Partial<Profile>) => void;
  onDataWiped: () => void;
}

const REGIONS: { value: Region; label: string }[] = [
  { value: "international", label: "International (show all helplines)" },
  { value: "us-ca", label: "US / Canada — 988 first" },
  { value: "india", label: "India — 14416 first" },
  { value: "uk-ie", label: "UK / Ireland — 116 123 first" },
];

const STYLES: { value: CommunicationStyle; label: string; hint: string }[] = [
  { value: "gentle", label: "Gentle", hint: "Warm, unhurried wording" },
  { value: "direct", label: "Direct", hint: "Clear, to-the-point wording" },
  { value: "brief", label: "Brief", hint: "Shorter replies (crisis and exercise replies stay complete)" },
];

export const ProfileSettings = ({ profile, onUpdateProfile, onDataWiped }: ProfileSettingsProps) => {
  const { user, loading: authLoading, signInWithEmail, signUpWithEmail, signOut } = useAuth();
  const {
    user: firebaseUser,
    loading: firebaseLoading,
    signInWithGoogle: signInWithGoogleFirebase,
    signOutFirebase,
  } = useFirebaseAuth();
  const [firebaseError, setFirebaseError] = useState<string | null>(null);
  const [firebaseBusy, setFirebaseBusy] = useState(false);
  const preferredNameAppliedForRef = useRef<string | null>(null);

  // Welcome Firebase users by name: prefill preferred name once from Google profile.
  useEffect(() => {
    if (
      firebaseUser &&
      firebaseUser.displayName &&
      !profile.preferredName &&
      preferredNameAppliedForRef.current !== firebaseUser.uid
    ) {
      preferredNameAppliedForRef.current = firebaseUser.uid;
      onUpdateProfile({ preferredName: firebaseUser.displayName.split(" ")[0] });
    }
  }, [firebaseUser, profile.preferredName, onUpdateProfile]);

  const handleFirebaseGoogle = async () => {
    setFirebaseBusy(true);
    setFirebaseError(null);
    try {
      await signInWithGoogleFirebase();
      toast.success("Signed in with Google. Welcome!");
    } catch (err) {
      const code = (err as { code?: string })?.code ?? "";
      if (code === "auth/operation-not-allowed" || code === "auth/configuration-not-found") {
        setFirebaseError(
          "Google sign-in is not enabled yet for this Firebase project. In Firebase Console (mindmate-chat-9975) → Authentication → Get started (if shown) → Sign-in method → Google → Enable → Save, then try again.",
        );
      } else if (code === "auth/unauthorized-domain") {
        setFirebaseError(
          "This domain is not authorized yet. In Firebase Console → Authentication → Settings → Authorized domains, add this site's domain, then try again.",
        );
      } else if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
        setFirebaseError("Sign-in popup was closed before completing. Please try again.");
      } else {
        setFirebaseError(err instanceof Error ? err.message : "Google sign-in failed. Please try again.");
      }
    } finally {
      setFirebaseBusy(false);
    }
  };

  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [newGoal, setNewGoal] = useState("");
  const [confirmWipe, setConfirmWipe] = useState(false);
  const [notificationState, setNotificationState] = useState<string>(
    typeof Notification !== "undefined" ? Notification.permission : "unsupported",
  );

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError(null);
    try {
      if (authMode === "login") {
        await signInWithEmail(email.trim(), password);
        toast.success("Signed in. Welcome back.");
      } else {
        const { needsEmailConfirmation } = await signUpWithEmail(email.trim(), password);
        toast.success(
          needsEmailConfirmation
            ? "Account created — please confirm via the email we sent you, then sign in."
            : "Account created and signed in.",
        );
        if (!needsEmailConfirmation) setPassword("");
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setAuthBusy(false);
    }
  };

  const requestNotificationPermission = async () => {
    if (typeof Notification === "undefined") {
      toast.error("This browser does not support notifications.");
      return;
    }
    const result = await Notification.requestPermission();
    setNotificationState(result);
    toast[result === "granted" ? "success" : "error"](
      result === "granted"
        ? "Notifications enabled — reminders will follow your times below."
        : "Notification permission was not granted. In-app reminders still work while MindMate is open.",
    );
  };

  const sendTestNotification = () => {
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      new Notification("MindMate reminder", {
        body: "This is a test reminder. Small steps matter — how are you feeling right now?",
      });
      toast.success("Test notification sent.");
    } else {
      toast.error("Enable notifications first (button above), then send a test.");
    }
  };

  const downloadAllData = () => {
    const blob = new Blob([exportAllData()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "mindmate-data-export.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.success("Your data export downloaded.");
  };

  const wipe = () => {
    wipeAllData();
    setConfirmWipe(false);
    onDataWiped();
    toast.success("All local MindMate data deleted from this device.");
  };

  const addGoal = () => {
    const text = newGoal.trim();
    if (!text) return;
    onUpdateProfile({
      goals: [...profile.goals, { id: newId(), text, done: false, createdAt: new Date().toISOString() }],
    });
    setNewGoal("");
  };

  return (
    <div className="min-h-screen bg-gradient-subtle">
      <div className="container mx-auto max-w-4xl space-y-6 px-4 py-10">
        <header className="text-center">
          <h1 className="text-3xl font-bold text-foreground">Profile & settings</h1>
          <p className="mt-1 text-muted-foreground">
            Personalise MindMate, control your data, and keep reminders gentle.
          </p>
        </header>

        {/* Account */}
        <Card className="border-0 bg-card/80 p-6 shadow-soft">
          <h2 className="mb-1 flex items-center gap-2 font-semibold text-foreground">
            <User className="h-5 w-5 text-primary" /> Account
          </h2>
          {/* Firebase Google sign-in */}
          <div className="mb-5 rounded-xl border border-border/60 p-4">
            {firebaseLoading ? (
              <p className="text-sm text-muted-foreground">Checking Google sign-in…</p>
            ) : firebaseUser ? (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-3">
                  {firebaseUser.photoURL && (
                    <img
                      src={firebaseUser.photoURL}
                      alt=""
                      className="h-10 w-10 rounded-full"
                      referrerPolicy="no-referrer"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {firebaseUser.displayName ?? "Google user"}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{firebaseUser.email}</p>
                  </div>
                  <Badge variant="secondary">Google · Firebase</Badge>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void signOutFirebase().then(() => toast.success("Signed out of Google."))}
                >
                  <LogOut className="mr-2 h-4 w-4" /> Sign out of Google
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                <Button onClick={() => void handleFirebaseGoogle()} disabled={firebaseBusy} className="w-full sm:w-auto">
                  <GoogleIcon /> {firebaseBusy ? "Signing in…" : "Continue with Google"}
                </Button>
                <p className="text-xs text-muted-foreground">
                  One tap with your Google account — no password to remember. Powered by Firebase Authentication.
                </p>
              </div>
            )}
            {firebaseError && (
              <p role="alert" className="mt-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {firebaseError}
              </p>
            )}
          </div>

          <p className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <span className="h-px flex-1 bg-border" /> or with email (Supabase) <span className="h-px flex-1 bg-border" />
          </p>

          {authLoading ? (
            <p className="text-sm text-muted-foreground">Checking your session…</p>
          ) : user ? (
            <div className="space-y-3">
              <p className="text-sm text-foreground">
                Signed in as <Badge variant="secondary">{user.email}</Badge>
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Your chats, mood entries and journal are stored privately on this device and are not
                shared. Account sign-in secures access to MindMate; cross-device sync is not enabled
                yet — use Export (below) to move your data.
              </p>
              <Button variant="outline" onClick={() => void signOut().then(() => toast.success("Signed out."))}>
                <LogOut className="mr-2 h-4 w-4" /> Sign out
              </Button>
            </div>
          ) : (
            <form onSubmit={handleAuthSubmit} className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Create an account or sign in with email (separate from Google/Firebase — both keep
                your data on this device).
              </p>
              <div className="flex gap-2" role="group" aria-label="Auth mode">
                <Button type="button" size="sm" variant={authMode === "login" ? "default" : "outline"} onClick={() => setAuthMode("login")}>
                  Sign in
                </Button>
                <Button type="button" size="sm" variant={authMode === "signup" ? "default" : "outline"} onClick={() => setAuthMode("signup")}>
                  Create account
                </Button>
              </div>
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                aria-label="Email address"
                autoComplete="email"
              />
              <Input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (6+ characters)"
                aria-label="Password"
                autoComplete={authMode === "login" ? "current-password" : "new-password"}
              />
              {authError && (
                <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{authError}</p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={authBusy}>
                  <Mail className="mr-2 h-4 w-4" /> {authMode === "login" ? "Sign in" : "Create account"}
                </Button>
              </div>
            </form>
          )}
        </Card>

        {/* Personalisation */}
        <Card className="border-0 bg-card/80 p-6 shadow-soft">
          <h2 className="mb-4 font-semibold text-foreground">Personalisation</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="preferred-name" className="mb-1.5 block text-sm font-medium text-foreground">
                Preferred name
              </label>
              <Input
                id="preferred-name"
                value={profile.preferredName}
                onChange={(e) => onUpdateProfile({ preferredName: e.target.value })}
                placeholder="e.g. Alex — MindMate will use this"
                autoComplete="name"
              />
            </div>
            <div>
              <label htmlFor="region" className="mb-1.5 block text-sm font-medium text-foreground">
                Your region (for helplines)
              </label>
              <select
                id="region"
                value={profile.region}
                onChange={(e) => onUpdateProfile({ region: e.target.value as Region })}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                {REGIONS.map((r) => (
                  <option key={r.value} value={r.value}>{r.label}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="mt-4">
            <p className="mb-2 text-sm font-medium text-foreground">Preferred communication style</p>
            <div className="flex flex-wrap gap-2">
              {STYLES.map((s) => (
                <Button
                  key={s.value}
                  type="button"
                  size="sm"
                  variant={profile.style === s.value ? "default" : "outline"}
                  onClick={() => onUpdateProfile({ style: s.value })}
                  title={s.hint}
                >
                  {s.label}
                </Button>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              {STYLES.find((s) => s.value === profile.style)?.hint}
            </p>
          </div>
          <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-border/60 p-3">
            <div>
              <p className="text-sm font-medium text-foreground">Theme</p>
              <p className="text-xs text-muted-foreground">Light or dark — your choice, remembered on this device.</p>
            </div>
            <ThemeToggle />
          </div>
        </Card>

        {/* Goals */}
        <Card className="border-0 bg-card/80 p-6 shadow-soft">
          <h2 className="mb-3 flex items-center gap-2 font-semibold text-foreground">
            <Goal className="h-5 w-5 text-primary" /> Wellness goals
          </h2>
          <p className="mb-3 text-sm text-muted-foreground">
            Small, kind goals — one mindful break, a walk, lights-out by eleven. Tick them off on your dashboard.
          </p>
          <ul className="mb-4 space-y-2">
            {profile.goals.map((goal) => (
              <li key={goal.id} className="flex items-center gap-2 rounded-lg bg-muted/40 px-3 py-2 text-sm">
                <button
                  type="button"
                  aria-pressed={goal.done}
                  aria-label={`Mark goal ${goal.done ? "not done" : "done"}: ${goal.text}`}
                  onClick={() =>
                    onUpdateProfile({ goals: profile.goals.map((g) => (g.id === goal.id ? { ...g, done: !g.done } : g)) })
                  }
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${goal.done ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/50"}`}
                >
                  {goal.done && <Check className="h-3 w-3" />}
                </button>
                <span className={`flex-1 ${goal.done ? "text-muted-foreground line-through" : "text-foreground"}`}>{goal.text}</span>
                <Button
                  variant="ghost" size="sm" className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                  aria-label={`Delete goal ${goal.text}`}
                  onClick={() => onUpdateProfile({ goals: profile.goals.filter((g) => g.id !== goal.id) })}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </li>
            ))}
            {profile.goals.length === 0 && <li className="text-sm text-muted-foreground">No goals yet.</li>}
          </ul>
          <div className="flex gap-2">
            <Input
              value={newGoal}
              onChange={(e) => setNewGoal(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addGoal(); } }}
              placeholder="Add a small wellness goal…"
              aria-label="New wellness goal"
            />
            <Button onClick={addGoal}>Add goal</Button>
          </div>
        </Card>

        {/* Reminders */}
        <Card className="border-0 bg-card/80 p-6 shadow-soft">
          <h2 className="mb-1 flex items-center gap-2 font-semibold text-foreground">
            <Bell className="h-5 w-5 text-primary" /> Reminders & notifications
          </h2>
          <p className="mb-4 text-xs leading-relaxed text-muted-foreground">
            Browser notifications only arrive while this device/browser allows them and MindMate is
            open. In-app reminders always work while the app is open. Permission:{" "}
            <Badge variant="secondary">{notificationState}</Badge>
          </p>
          <div className="space-y-3">
            {(
              [
                { key: "mood", label: "Daily mood check-in", timeKey: "checkInTime" as const, desc: "A gentle nudge to log how you feel." },
                { key: "journal", label: "Journaling reminder", timeKey: "journalTime" as const, desc: "Time to write a few honest lines." },
                { key: "wellness", label: "Wellness activity reminder", timeKey: "wellnessTime" as const, desc: "A prompt for a breathing exercise or mindful break." },
              ]
            ).map((row) => (
              <div key={row.key} className="flex flex-wrap items-center gap-3 rounded-xl border border-border/60 p-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground">{row.label}</p>
                  <p className="text-xs text-muted-foreground">{row.desc}</p>
                </div>
                <Input
                  type="time"
                  value={profile[row.timeKey]}
                  onChange={(e) => onUpdateProfile({ [row.timeKey]: e.target.value } as Partial<Profile>)}
                  className="w-32"
                  aria-label={`${row.label} time`}
                />
                <Switch
                  checked={profile.notifications[row.key]}
                  onCheckedChange={(checked) =>
                    onUpdateProfile({ notifications: { ...profile.notifications, [row.key]: checked } })
                  }
                  aria-label={`Enable ${row.label} reminders`}
                />
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => void requestNotificationPermission()}>
              Enable browser notifications
            </Button>
            <Button variant="outline" onClick={sendTestNotification}>
              Send test notification
            </Button>
          </div>
        </Card>

        {/* Privacy */}
        <Card className="border-0 bg-card/80 p-6 shadow-soft">
          <h2 className="mb-1 flex items-center gap-2 font-semibold text-foreground">
            <ShieldCheck className="h-5 w-5 text-primary" /> Privacy & your data
          </h2>
          <p className="mb-4 text-xs leading-relaxed text-muted-foreground">
            MindMate stores chats, mood entries and journal entries locally on this device. Nothing is
            shared or sold. Google sign-in uses Firebase Authentication and email sign-in uses
            Supabase Auth, both over encrypted (HTTPS) connections; account deletion for those
            accounts must be requested via the service owner, but you can delete all local data
            instantly below — that is the data this app holds.
          </p>
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border/60 p-3">
              <div>
                <p className="text-sm font-medium text-foreground">Save chat history</p>
                <p className="text-xs text-muted-foreground">
                  When off, new conversations live only in memory and disappear when you leave the chat.
                </p>
              </div>
              <Switch
                checked={profile.chatHistoryEnabled}
                onCheckedChange={(checked) => onUpdateProfile({ chatHistoryEnabled: checked })}
                aria-label="Save chat history"
              />
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border/60 p-3">
              <div>
                <p className="text-sm font-medium text-foreground">Analyse my journal entries</p>
                <p className="text-xs text-muted-foreground">
                  Consent for emotion tags, recurring themes and summaries in your journal. Off by default.
                </p>
              </div>
              <Switch
                checked={profile.journalAnalysisConsent}
                onCheckedChange={(checked) => onUpdateProfile({ journalAnalysisConsent: checked })}
                aria-label="Consent to journal analysis"
              />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="outline" onClick={downloadAllData}>
              <Download className="mr-2 h-4 w-4" /> Export all my data (JSON)
            </Button>
            {confirmWipe ? (
              <>
                <Button variant="destructive" onClick={wipe}>
                  <Trash2 className="mr-2 h-4 w-4" /> Yes, delete everything on this device
                </Button>
                <Button variant="ghost" onClick={() => setConfirmWipe(false)}>Keep my data</Button>
              </>
            ) : (
              <Button variant="outline" className="text-destructive hover:text-destructive" onClick={() => setConfirmWipe(true)}>
                <Trash2 className="mr-2 h-4 w-4" /> Delete all local data…
              </Button>
            )}
          </div>
        </Card>

        {/* Privacy policy + safety */}
        <Card className="border-0 bg-card/80 p-6 shadow-soft">
          <h2 className="mb-3 flex items-center gap-2 font-semibold text-foreground">
            <Lock className="h-5 w-5 text-primary" /> Privacy policy & safety
          </h2>
          <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">
            <p>
              <strong className="text-foreground">What MindMate stores:</strong> conversations, mood
              check-ins, journal entries, goals and settings — on this device (browser storage).
              If you sign in, authentication is handled by Supabase Auth over encrypted (HTTPS)
              connections; your wellness entries are not uploaded to a server by this app.
            </p>
            <p>
              <strong className="text-foreground">What MindMate never does:</strong> sell or share
              your conversations, diagnose any mental health condition, or claim to replace a
              therapist, doctor or emergency service. Emotion labels describe words you wrote here;
              they are not medical assessments.
            </p>
            <p>
              <strong className="text-foreground">Your controls:</strong> turn off chat-history saving,
              withdraw journal-analysis consent, export everything as JSON, or delete all local data
              above — anytime, without contacting support.
            </p>
            <p>
              <strong className="text-foreground">In a crisis:</strong> MindMate prioritises human
              help. Call/text <strong className="text-foreground">988</strong> (US/Canada),{" "}
              <strong className="text-foreground">14416</strong> (India Tele-MANAS),{" "}
              <strong className="text-foreground">116 123</strong> (UK/Ireland Samaritans), or your
              local emergency number (112/911) — free, confidential, 24/7. Your region setting puts
              the closest helpline first.
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
};
