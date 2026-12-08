import { SerialNumberTable } from '../../../components/ui/SerialNumberTable';
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { apiRequest } from "../../../lib/api-client";
import { formatDate, todayIso } from "../../../lib/formatters";
import { AppShell } from "../../../components/layout/AppShell";
import { Badge } from "../../../components/ui/Badge";
import { Card, KpiCard } from "../../../components/ui/Card";
import {
  paginateItems,
  PaginationBar,
} from "../../../components/ui/PaginationBar";
import {
  ErrorBanner,
  LoadingSkeleton,
} from "../../../components/feedback/StatusStates";

interface AdminDashboardData {
  kpis: {
    totalEmployees: number;
    presentToday: number;
    absentToday: number;
    attendanceRate: number;
    activeProjects: number;
    onHoldProjects: number;
    completedProjects: number;
    totalShopProfiles: number;
  };
  attendanceOverview: Array<{ label: string; date: string; rate: number }>;
  projectOverview: {
    onDevelopment: number;
    onHold: number;
    completed: number;
    cancelled: number;
  };
  salesOverview: {
    totalShops: number;
    openAndDiscussed: number;
    followUpsDue: number;
    onDevelopment: number;
    completed: number;
  };
  recentActivities: Array<{
    id: string;
    module: string;
    description: string;
    statusLabel: string;
    createdAt: string;
    actorName: string | null;
    actorEmail: string | null;
  }>;
}

export function AdminDashboardPage() {
  const navigate = useNavigate();
  const [activityPage, setActivityPage] = useState(1);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["dashboard", "admin"],
    queryFn: () => apiRequest<AdminDashboardData>("/dashboard/admin"),
  });

  const totalProjects = data
    ? Math.max(
        1,
        data.projectOverview.onDevelopment +
          data.projectOverview.onHold +
          data.projectOverview.completed +
          data.projectOverview.cancelled,
      )
    : 1;

  return (
    <AppShell breadcrumbs={["Admin Dashboard"]}>
      <div className="flex flex-wrap items-center justify-between gap-lg">
        <div className="flex flex-col gap-xs">
          <h1 className="font-headline text-headline-lg">Executive Overview</h1>
          <p className="font-body text-body-md text-light-on-surface-secondary dark:text-dark-on-surface-secondary">
            Unified operations across Office, Sales, and Projects —{" "}
            {formatDate(todayIso())}
          </p>
        </div>
        {/* <div className="flex flex-wrap items-center gap-sm">
          <Button
            variant="secondary"
            icon="storefront"
            onClick={() => navigate('/sales/shops')}
          >
            View Sales Overview
          </Button>
        </div> */}
      </div>

      {isLoading && <LoadingSkeleton rows={6} />}
      {error && (
        <ErrorBanner message={error.message} onRetry={() => void refetch()} />
      )}

      {data && (
        <>
          {/* 8 KPI Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-lg">
            <KpiCard
              label="Total Employees"
              value={data.kpis.totalEmployees}
              icon="groups"
              accentClass="bg-office-light text-office-accent"
            />
            <KpiCard
              label="Present Today"
              value={data.kpis.presentToday}
              icon="check_circle"
              accentClass="bg-success-light text-success-text"
              valueClass="text-success-text dark:text-success"
            />
            <KpiCard
              label="Absent Today"
              value={data.kpis.absentToday}
              icon="cancel"
              accentClass="bg-danger-light text-danger-text"
              valueClass="text-danger-text dark:text-danger"
            />
            <KpiCard
              label="Attendance Rate"
              value={`${data.kpis.attendanceRate}%`}
              icon="percent"
              accentClass="bg-office-light text-office-accent"
            />
            <KpiCard
              label="Active Projects"
              value={data.kpis.activeProjects}
              icon="code_blocks"
              accentClass="bg-project-light text-project-accent"
            />
            <KpiCard
              label="On Hold Projects"
              value={data.kpis.onHoldProjects}
              icon="pause_circle"
              accentClass="bg-warning-light text-warning-text"
              valueClass="text-warning-text dark:text-warning"
            />
            <KpiCard
              label="Completed Projects"
              value={data.kpis.completedProjects}
              icon="task_alt"
              accentClass="bg-project-light text-project-accent"
            />
            <KpiCard
              label="Total Shop Profiles"
              value={data.kpis.totalShopProfiles}
              icon="storefront"
              accentClass="bg-sales-light text-sales-text"
            />
          </section>

          {/* Module Analytics Grid */}
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-lg">
            <Card className="p-xl flex flex-col gap-lg">
              <div className="flex items-center justify-between gap-sm">
                <div className="flex items-center gap-sm">
                  <span className="w-2.5 h-2.5 rounded-full bg-office-accent" />
                  <h2 className="font-headline text-headline-sm">
                    Attendance Overview
                  </h2>
                </div>
                <Badge variant="office">Last 7 Days</Badge>
              </div>
              <div className="grid grid-cols-7 gap-sm items-end h-32 pt-md">
                {data.attendanceOverview.map((d) => (
                  <div
                    key={d.date}
                    className="flex flex-col items-center gap-xs h-full justify-end"
                  >
                    <div
                      className="w-full bg-office-accent rounded-sm transition-all"
                      style={{ height: `${Math.max(8, d.rate)}%` }}
                      title={`${d.date}: ${d.rate}%`}
                    />
                    <span className="text-label-sm text-light-on-surface-secondary tabular-nums">
                      {d.label}
                    </span>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-xl flex flex-col gap-lg">
              <div className="flex items-center justify-between gap-sm">
                <div className="flex items-center gap-sm">
                  <span className="w-2.5 h-2.5 rounded-full bg-project-accent" />
                  <h2 className="font-headline text-headline-sm">
                    Project Overview
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigate("/projects/on-hold")}
                  className="font-label text-label-md text-project-accent hover:underline"
                >
                  View On Hold
                </button>
              </div>
              <div className="flex flex-col gap-md">
                {[
                  {
                    label: "On Development",
                    value: data.projectOverview.onDevelopment,
                    color: "bg-project-accent",
                  },
                  {
                    label: "On Hold",
                    value: data.projectOverview.onHold,
                    color: "bg-warning",
                  },
                  {
                    label: "Completed",
                    value: data.projectOverview.completed,
                    color: "bg-success",
                  },
                  {
                    label: "Cancelled",
                    value: data.projectOverview.cancelled,
                    color: "bg-danger",
                  },
                ].map((bar) => (
                  <div key={bar.label} className="flex flex-col gap-xs">
                    <div className="flex justify-between text-body-sm">
                      <span>{bar.label}</span>
                      <span className="font-medium tabular-nums">
                        {bar.value}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-light-elevated dark:bg-dark-elevated overflow-hidden">
                      <div
                        className={`h-full ${bar.color} rounded-full`}
                        style={{
                          width: `${Math.round((bar.value / totalProjects) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-xl flex flex-col gap-lg">
              <div className="flex items-center justify-between gap-sm">
                <div className="flex items-center gap-sm">
                  <span className="w-2.5 h-2.5 rounded-full bg-sales-accent" />
                  <h2 className="font-headline text-headline-sm">
                    Sales Overview
                  </h2>
                </div>
                <Badge variant="sales">
                  {data.salesOverview.totalShops} Shops
                </Badge>
              </div>
              <div className="grid grid-cols-2 gap-md">
                <div className="p-md rounded bg-light-elevated dark:bg-dark-elevated flex flex-col gap-xs">
                  <span className="text-body-sm text-light-on-surface-secondary">
                    Open &amp; Discussed
                  </span>
                  <span className="font-headline text-headline-md text-sales-text dark:text-sales-accent tabular-nums">
                    {data.salesOverview.openAndDiscussed}
                  </span>
                </div>
                <div className="p-md rounded bg-light-elevated dark:bg-dark-elevated flex flex-col gap-xs">
                  <span className="text-body-sm text-light-on-surface-secondary">
                    Follow-ups Due
                  </span>
                  <span className="font-headline text-headline-md text-warning-text tabular-nums">
                    {data.salesOverview.followUpsDue}
                  </span>
                </div>
                <div className="p-md rounded bg-light-elevated dark:bg-dark-elevated flex flex-col gap-xs">
                  <span className="text-body-sm text-light-on-surface-secondary">
                    On Development
                  </span>
                  <span className="font-headline text-headline-md text-project-accent tabular-nums">
                    {data.salesOverview.onDevelopment}
                  </span>
                </div>
                <div className="p-md rounded bg-light-elevated dark:bg-dark-elevated flex flex-col gap-xs">
                  <span className="text-body-sm text-light-on-surface-secondary">
                    Completed
                  </span>
                  <span className="font-headline text-headline-md text-success-text tabular-nums">
                    {data.salesOverview.completed}
                  </span>
                </div>
              </div>
            </Card>
          </section>

          {/* Recent Activities Audit Table */}
          <Card className="overflow-hidden">
            <div className="px-xl py-lg border-b border-light-border dark:border-dark-border flex items-center justify-between">
              <h2 className="font-headline text-headline-md">
                Recent Activities
              </h2>
              <span className="text-body-sm text-light-on-surface-secondary">
                Cross-module audit log
              </span>
            </div>
            <div className="overflow-x-auto">
              <SerialNumberTable className="w-full text-left border-collapse">
                <thead className="bg-light-elevated dark:bg-dark-elevated border-b border-light-border dark:border-dark-border">
                  <tr>
                    <th className="px-xl py-md text-label-md">
                      Activity Description
                    </th>
                    <th className="px-xl py-md text-label-md">Actor</th>
                    <th className="px-xl py-md text-label-md">Module</th>
                    <th className="px-xl py-md text-label-md">Date</th>
                    <th className="px-xl py-md text-label-md">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-border dark:divide-dark-border">
                  {paginateItems(data.recentActivities, activityPage).items.map(
                    (act) => (
                      <tr
                        key={act.id}
                        className="hover:bg-light-elevated/60 dark:hover:bg-dark-elevated/60"
                      >
                        <td className="px-xl py-md text-body-md">
                          {act.description}
                        </td>
                        <td className="px-xl py-md text-body-md">
                          {act.actorName ?? act.actorEmail ?? "System"}
                        </td>
                        <td className="px-xl py-md">
                          <Badge
                            variant={
                              act.module === "SALES"
                                ? "sales"
                                : act.module === "PROJECTS"
                                  ? "project"
                                  : "office"
                            }
                          >
                            {act.module}
                          </Badge>
                        </td>
                        <td className="px-xl py-md text-body-sm text-light-on-surface-secondary tabular-nums">
                          {formatDate(act.createdAt)}
                        </td>
                        <td className="px-xl py-md">
                          <Badge variant="info">{act.statusLabel}</Badge>
                        </td>
                      </tr>
                    ),
                  )}
                  {data.recentActivities.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-xl py-xl text-center text-body-sm text-light-on-surface-secondary"
                      >
                        No audit activity recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </SerialNumberTable>
            </div>
            <PaginationBar
              page={activityPage}
              totalRecords={data.recentActivities.length}
              onPageChange={setActivityPage}
              itemLabel="activities"
            />
          </Card>
        </>
      )}
    </AppShell>
  );
}
