import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { BarChart3, Flame, Heart, Sparkles, TrendingUp } from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { loadConversations, loadMoodEntries } from "@/lib/storage";
import {
  compareWeeks,
  generateWeeklyStory,
  getCheckInStreak,
  getEmotionDistribution,
  getMonthlySeries,
  getMoodActivityConnection,
  getMostFrequentEmotions,
  getPositiveStreak,
  getRecurringStressPattern,
  getRepeatedNegativePattern,
  getWeeklySeries,
} from "@/lib/insights";
import type { AppView } from "./Dashboard";

const PIE_COLORS = [
  "#7c6bd9", "#e8a13c", "#4caf7d", "#d94f70", "#3f8fbf",
  "#c46bd9", "#6b8e4e", "#c9a227", "#8d6e63", "#546e7a",
];

interface MoodInsightsProps {
  onNavigate: (view: AppView) => void;
  refreshKey: number;
}

export const MoodInsights = ({ onNavigate, refreshKey }: MoodInsightsProps) => {
  const [weekOffset, setWeekOffset] = useState(0);

  const data = useMemo(() => {
    void refreshKey;
    const entries = loadMoodEntries();
    const conversations = loadConversations();
    return {
      entries,
      weekly: getWeeklySeries(entries, weekOffset),
      monthly: getMonthlySeries(entries),
      distribution: getEmotionDistribution(entries),
      mostFrequent: getMostFrequentEmotions(entries),
      streak: getCheckInStreak(entries),
      positiveStreak: getPositiveStreak(entries),
      comparison: compareWeeks(entries),
      stressPattern: getRecurringStressPattern(entries),
      negativePattern: getRepeatedNegativePattern(conversations),
      activityConnection: getMoodActivityConnection(entries),
      story: generateWeeklyStory(entries),
    };
  }, [refreshKey, weekOffset]);

  const chartData = (series: { label: string; avgScore: number | null }[]) =>
    series.map((d) => ({ day: d.label, score: d.avgScore }));

  if (data.entries.length === 0) {
    return (
      <div className="min-h-screen bg-gradient-subtle">
        <div className="container mx-auto max-w-3xl px-4 py-16 text-center">
          <BarChart3 className="mx-auto mb-4 h-10 w-10 text-primary" />
          <h1 className="text-3xl font-bold text-foreground">Mood insights</h1>
          <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
            Your charts, trends and weekly emotional story will appear here once you start
            checking in. A few honest check-ins are all it takes — no perfect scores needed.
          </p>
          <Button className="mt-6" size="lg" onClick={() => onNavigate("mood")}>
            Do your first mood check-in
          </Button>
        </div>
      </div>
    );
  }

  const weekLabel =
    weekOffset === 0 ? "This week" : weekOffset === -1 ? "Last week" : `${-weekOffset} weeks ago`;

  return (
    <div className="min-h-screen bg-gradient-subtle">
      <div className="container mx-auto max-w-6xl space-y-6 px-4 py-10">
        <header className="text-center">
          <h1 className="text-3xl font-bold text-foreground">Mood insights</h1>
          <p className="mt-1 text-muted-foreground">
            Patterns from your check-ins and chats — descriptive only, never a diagnosis.
          </p>
        </header>

        <div className="grid gap-4 sm:grid-cols-3">
          <Card className="border-0 bg-card/80 p-5 text-center shadow-soft">
            <Flame className="mx-auto mb-1 h-6 w-6 text-primary" />
            <p className="text-2xl font-bold text-foreground">{data.streak} day{data.streak === 1 ? "" : "s"}</p>
            <p className="text-sm text-muted-foreground">Check-in streak</p>
          </Card>
          <Card className="border-0 bg-card/80 p-5 text-center shadow-soft">
            <Heart className="mx-auto mb-1 h-6 w-6 text-primary" />
            <p className="text-2xl font-bold text-foreground">{data.positiveStreak} day{data.positiveStreak === 1 ? "" : "s"}</p>
            <p className="text-sm text-muted-foreground">Positive mood streak (avg ≥ 7)</p>
          </Card>
          <Card className="border-0 bg-card/80 p-5 text-center shadow-soft">
            <TrendingUp className="mx-auto mb-1 h-6 w-6 text-primary" />
            <p className="text-2xl font-bold text-foreground">
              {data.comparison.thisWeekAvg !== null ? `${data.comparison.thisWeekAvg}/10` : "—"}
            </p>
            <p className="text-sm text-muted-foreground">This week&apos;s average mood</p>
          </Card>
        </div>

        <Card className="border-0 bg-gradient-calm p-6 shadow-soft">
          <h2 className="mb-2 flex items-center gap-2 font-semibold text-foreground">
            <Sparkles className="h-5 w-5 text-primary" /> Your weekly emotional story
          </h2>
          <p className="leading-relaxed text-foreground/90">{data.story}</p>
          {data.mostFrequent.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {data.mostFrequent.map((f) => (
                <Badge key={f.name} variant="secondary">
                  Most frequent: {f.name} ({f.value})
                </Badge>
              ))}
            </div>
          )}
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="border-0 bg-card/80 p-6 shadow-soft">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold text-foreground">Weekly mood chart — {weekLabel}</h2>
              <div className="flex gap-1">
                <Button size="sm" variant="outline" disabled={weekOffset === 0} onClick={() => setWeekOffset((w) => w - 1)}>
                  Earlier week
                </Button>
                <Button size="sm" variant="outline" disabled={weekOffset >= 0} onClick={() => setWeekOffset((w) => w + 1)}>
                  Later week
                </Button>
                {weekOffset !== 0 && (
                  <Button size="sm" variant="ghost" onClick={() => setWeekOffset(0)}>
                    This week
                  </Button>
                )}
              </div>
            </div>
            <div className="h-56" role="img" aria-label="Weekly mood chart">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData(data.weekly)}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                  <XAxis dataKey="day" />
                  <YAxis domain={[0, 10]} ticks={[0, 2.5, 5, 7.5, 10]} />
                  <Tooltip formatter={(value: number | null) => (value === null ? "No check-in" : `${value}/10`)} />
                  <Line type="monotone" dataKey="score" name="Mood score" stroke="#7c6bd9" strokeWidth={2.5} connectNulls dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {data.comparison.text}
            </p>
          </Card>

          <Card className="border-0 bg-card/80 p-6 shadow-soft">
            <h2 className="mb-3 font-semibold text-foreground">Monthly mood chart</h2>
            <div className="h-56" role="img" aria-label="Monthly mood chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData(data.monthly)}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                  <XAxis dataKey="day" tick={{ fontSize: 10 }} interval={2} />
                  <YAxis domain={[0, 10]} ticks={[0, 5, 10]} />
                  <Tooltip formatter={(value: number | null) => (value === null ? "No check-in" : `${value}/10`)} />
                  <Bar dataKey="score" name="Mood score" fill="#7c6bd9" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Daily average mood score this month, out of 10.</p>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="border-0 bg-card/80 p-6 shadow-soft">
            <h2 className="mb-3 font-semibold text-foreground">Emotion distribution</h2>
            {data.distribution.length === 0 ? (
              <p className="text-sm text-muted-foreground">No emotions tagged yet.</p>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.distribution}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={55}
                      outerRadius={90}
                      paddingAngle={2}
                    >
                      {data.distribution.map((slice, i) => (
                        <Cell key={slice.name} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          <Card className="border-0 bg-card/80 p-6 shadow-soft">
            <h2 className="mb-3 font-semibold text-foreground">Patterns MindMate noticed</h2>
            <ul className="space-y-3 text-sm leading-relaxed text-foreground">
              {data.stressPattern ? <li>• {data.stressPattern}</li> : null}
              {data.negativePattern ? <li>• {data.negativePattern}</li> : null}
              {data.activityConnection ? <li>• {data.activityConnection}</li> : null}
              {!data.stressPattern && !data.negativePattern && !data.activityConnection && (
                <li className="text-muted-foreground">
                  No strong recurring patterns yet. Keep checking in — a week or two of honest
                  entries is usually enough for patterns (like stress clustering on certain
                  weekdays, or mood links to sleep/exams) to become visible here.
                </li>
              )}
            </ul>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => onNavigate("mood")}>
                Add today&apos;s check-in
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  const text = [
                    "My MindMate mood insights",
                    "",
                    data.story,
                    "",
                    data.comparison.text,
                    data.stressPattern ?? "",
                    data.negativePattern ?? "",
                  ]
                    .filter(Boolean)
                    .join("\n");
                  void navigator.clipboard?.writeText(text).then(() => toast.success("Insights copied."));
                }}
              >
                Copy summary
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
