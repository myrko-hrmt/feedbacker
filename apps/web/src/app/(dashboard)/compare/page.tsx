'use client'

import { useState, useMemo, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useSearchParams, useRouter } from 'next/navigation'
import { get, post, del } from '@/lib/api-client'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from '@/components/ui/dialog'
import { GitCompare, Radar, BarChart3, TrendingUp, X, Save, BookmarkCheck, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar as RechartsRadar,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  LineChart,
  Line,
} from 'recharts'

interface Cycle {
  id: string
  name: string
  type: string
  status: string
  startsAt: string
  endsAt: string
}

interface CompareResponse {
  cycles: Array<{
    cycleId: string
    cycleName: string
    dimensions: Record<string, { average: number; count: number }>
  }>
  delta: Record<string, number>
}

interface Snapshot {
  id: string
  name: string
  selectedCycleIds: string[]
  config: Record<string, unknown>
  createdAt: string
}

const DIMENSION_LABELS: Record<string, string> = {
  communication: 'Communication',
  leadership: 'Leadership',
  technical: 'Technical',
  teamwork: 'Teamwork',
  innovation: 'Innovation',
  accountability: 'Accountability',
  growth: 'Growth',
}

const CYCLE_COLORS = [
  'hsl(220, 70%, 55%)',
  'hsl(160, 60%, 45%)',
  'hsl(340, 65%, 50%)',
  'hsl(45, 80%, 50%)',
  'hsl(280, 55%, 55%)',
]

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function RadarOverlayChart({ data }: { data: CompareResponse }) {
  const allDimensions = Object.keys(DIMENSION_LABELS)

  const chartData = allDimensions.map((dim) => {
    const point: Record<string, string | number> = {
      dimension: DIMENSION_LABELS[dim] ?? dim,
    }
    for (const cycle of data.cycles) {
      point[cycle.cycleId] = cycle.dimensions[dim]?.average ?? 0
    }
    return point
  })

  return (
    <ResponsiveContainer width="100%" height={400}>
      <RadarChart data={chartData}>
        <PolarGrid />
        <PolarAngleAxis dataKey="dimension" tick={{ fontSize: 12 }} />
        <PolarRadiusAxis angle={90} domain={[0, 5]} tick={{ fontSize: 10 }} />
        {data.cycles.map((cycle, i) => (
          <RechartsRadar
            key={cycle.cycleId}
            name={cycle.cycleName}
            dataKey={cycle.cycleId}
            stroke={CYCLE_COLORS[i % CYCLE_COLORS.length]}
            fill={CYCLE_COLORS[i % CYCLE_COLORS.length]}
            fillOpacity={0.1}
          />
        ))}
        <Legend />
      </RadarChart>
    </ResponsiveContainer>
  )
}

function GroupedBarChart({ data }: { data: CompareResponse }) {
  const allDimensions = Object.keys(DIMENSION_LABELS)

  const chartData = allDimensions.map((dim) => {
    const point: Record<string, string | number> = {
      dimension: DIMENSION_LABELS[dim] ?? dim,
    }
    for (const cycle of data.cycles) {
      point[cycle.cycleId] = cycle.dimensions[dim]?.average ?? 0
    }
    return point
  })

  return (
    <ResponsiveContainer width="100%" height={400}>
      <BarChart data={chartData}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="dimension" tick={{ fontSize: 11 }} />
        <YAxis domain={[0, 5]} tick={{ fontSize: 12 }} />
        <Tooltip />
        <Legend />
        {data.cycles.map((cycle, i) => (
          <Bar
            key={cycle.cycleId}
            dataKey={cycle.cycleId}
            name={cycle.cycleName}
            fill={CYCLE_COLORS[i % CYCLE_COLORS.length]}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}

function TrendLineChart({ data }: { data: CompareResponse }) {
  const allDimensions = Object.keys(DIMENSION_LABELS)

  const chartData = data.cycles.map((cycle) => {
    const point: Record<string, string | number> = {
      name: cycle.cycleName,
    }
    for (const dim of allDimensions) {
      point[dim] = cycle.dimensions[dim]?.average ?? 0
    }
    return point
  })

  const activeDimensions = allDimensions.filter((dim) =>
    data.cycles.some((c) => c.dimensions[dim]?.average !== undefined),
  )

  return (
    <ResponsiveContainer width="100%" height={400}>
      <LineChart data={chartData}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="name" tick={{ fontSize: 12 }} />
        <YAxis domain={[0, 5]} tick={{ fontSize: 12 }} />
        <Tooltip />
        <Legend />
        {activeDimensions.map((dim, i) => (
          <Line
            key={dim}
            type="monotone"
            dataKey={dim}
            name={DIMENSION_LABELS[dim] ?? dim}
            stroke={CYCLE_COLORS[i % CYCLE_COLORS.length]}
            strokeWidth={2}
            dot={{ r: 4 }}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  )
}

export default function ComparePage() {
  const [selectedCycleIds, setSelectedCycleIds] = useState<string[]>([])
  const [activeTab, setActiveTab] = useState('radar')
  const [saveDialogOpen, setSaveDialogOpen] = useState(false)
  const [snapshotName, setSnapshotName] = useState('')
  const [snapshotsOpen, setSnapshotsOpen] = useState(false)
  const [snapshotLoaded, setSnapshotLoaded] = useState(false)

  const searchParams = useSearchParams()
  const router = useRouter()
  const queryClient = useQueryClient()

  const {
    data: cycles,
    isLoading: cyclesLoading,
  } = useQuery({
    queryKey: ['cycles'],
    queryFn: () => get<Cycle[]>('/api/cycles'),
  })

  const closedCycles = useMemo(
    () => (cycles ?? []).filter((c) => c.status === 'closed'),
    [cycles],
  )

  // Snapshots query
  const { data: snapshots, isLoading: snapshotsLoading } = useQuery({
    queryKey: ['compare', 'snapshots'],
    queryFn: () => get<Snapshot[]>('/api/compare/snapshots'),
  })

  // Load snapshot from URL param on mount
  const snapshotIdParam = searchParams.get('snapshot')
  const { data: loadedSnapshot } = useQuery({
    queryKey: ['compare', 'snapshots', snapshotIdParam],
    queryFn: () => get<Snapshot>(`/api/compare/snapshots/${snapshotIdParam}`),
    enabled: !!snapshotIdParam && !snapshotLoaded,
  })

  useEffect(() => {
    if (loadedSnapshot && !snapshotLoaded) {
      setSelectedCycleIds(loadedSnapshot.selectedCycleIds)
      if (typeof loadedSnapshot.config?.activeTab === 'string') {
        setActiveTab(loadedSnapshot.config.activeTab)
      }
      setSnapshotLoaded(true)
    }
  }, [loadedSnapshot, snapshotLoaded])

  // Save snapshot mutation
  const saveMutation = useMutation({
    mutationFn: (data: { name: string; selectedCycleIds: string[]; config: Record<string, unknown> }) =>
      post<Snapshot>('/api/compare/snapshots', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['compare', 'snapshots'] })
      toast.success('Snapshot saved')
      setSaveDialogOpen(false)
      setSnapshotName('')
    },
    onError: () => {
      toast.error('Failed to save snapshot')
    },
  })

  // Delete snapshot mutation
  const deleteMutation = useMutation({
    mutationFn: (id: string) => del(`/api/compare/snapshots/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['compare', 'snapshots'] })
      toast.success('Snapshot deleted')
    },
    onError: () => {
      toast.error('Failed to delete snapshot')
    },
  })

  const cycleIdsParam = selectedCycleIds.join(',')
  const {
    data: compareData,
    isLoading: compareLoading,
    error: compareError,
  } = useQuery({
    queryKey: ['compare', cycleIdsParam],
    queryFn: () =>
      get<CompareResponse>(`/api/compare?cycleIds=${cycleIdsParam}`),
    enabled: selectedCycleIds.length >= 2,
  })

  function toggleCycle(cycleId: string) {
    setSelectedCycleIds((prev) => {
      if (prev.includes(cycleId)) {
        return prev.filter((id) => id !== cycleId)
      }
      if (prev.length >= 5) return prev
      return [...prev, cycleId]
    })
  }

  function removeCycle(cycleId: string) {
    setSelectedCycleIds((prev) => prev.filter((id) => id !== cycleId))
  }

  function handleSaveSnapshot() {
    if (!snapshotName.trim()) return
    saveMutation.mutate({
      name: snapshotName.trim(),
      selectedCycleIds,
      config: { activeTab },
    })
  }

  function handleLoadSnapshot(snapshot: Snapshot) {
    setSelectedCycleIds(snapshot.selectedCycleIds)
    if (typeof snapshot.config?.activeTab === 'string') {
      setActiveTab(snapshot.config.activeTab)
    }
    setSnapshotsOpen(false)
    router.replace(`/dashboard/compare?snapshot=${snapshot.id}`)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Compare Feedback</h1>
        <div className="flex items-center gap-2">
          {/* Saved Snapshots */}
          <Dialog open={snapshotsOpen} onOpenChange={setSnapshotsOpen}>
            <DialogTrigger render={<Button variant="outline" size="sm" />}>
              <BookmarkCheck className="mr-1.5 size-4" />
              Saved Snapshots
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Saved Snapshots</DialogTitle>
                <DialogDescription>
                  Load a previously saved comparison view.
                </DialogDescription>
              </DialogHeader>
              <div className="max-h-64 space-y-2 overflow-y-auto">
                {snapshotsLoading ? (
                  <div className="space-y-2">
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                  </div>
                ) : !snapshots?.length ? (
                  <p className="py-4 text-center text-sm text-muted-foreground">
                    No saved snapshots yet.
                  </p>
                ) : (
                  snapshots.map((snap) => (
                    <div
                      key={snap.id}
                      className="flex items-center justify-between rounded-md border px-3 py-2"
                    >
                      <button
                        type="button"
                        className="flex-1 text-left text-sm hover:underline"
                        onClick={() => handleLoadSnapshot(snap)}
                      >
                        <span className="font-medium">{snap.name}</span>
                        <span className="ml-2 text-xs text-muted-foreground">
                          {snap.selectedCycleIds.length} cycles
                        </span>
                      </button>
                      <button
                        type="button"
                        className="ml-2 rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive"
                        onClick={() => deleteMutation.mutate(snap.id)}
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </DialogContent>
          </Dialog>

          {/* Save Snapshot */}
          <Dialog open={saveDialogOpen} onOpenChange={setSaveDialogOpen}>
            <DialogTrigger
              render={
                <Button
                  size="sm"
                  disabled={selectedCycleIds.length < 2}
                />
              }
            >
              <Save className="mr-1.5 size-4" />
              Save Snapshot
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Save Comparison Snapshot</DialogTitle>
                <DialogDescription>
                  Save the current cycle selection and chart view for quick access later.
                </DialogDescription>
              </DialogHeader>
              <Input
                placeholder="Snapshot name"
                value={snapshotName}
                onChange={(e) => setSnapshotName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveSnapshot()
                }}
              />
              <DialogFooter>
                <DialogClose render={<Button variant="outline" />}>
                  Cancel
                </DialogClose>
                <Button
                  onClick={handleSaveSnapshot}
                  disabled={!snapshotName.trim() || saveMutation.isPending}
                >
                  {saveMutation.isPending ? 'Saving...' : 'Save'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Cycle selector */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <GitCompare className="size-4" />
            Select Cycles to Compare
          </CardTitle>
          <CardDescription>
            Choose 2–5 completed cycles to compare your scores across dimensions.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {cyclesLoading ? (
            <div className="flex flex-wrap gap-2">
              <Skeleton className="h-8 w-32" />
              <Skeleton className="h-8 w-40" />
              <Skeleton className="h-8 w-36" />
            </div>
          ) : closedCycles.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No completed cycles available for comparison.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                {closedCycles.map((cycle) => {
                  const isSelected = selectedCycleIds.includes(cycle.id)
                  return (
                    <button
                      key={cycle.id}
                      type="button"
                      onClick={() => toggleCycle(cycle.id)}
                      className={`inline-flex items-center rounded-md border px-3 py-1.5 text-sm transition-colors ${
                        isSelected
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-input bg-background hover:bg-muted'
                      } ${
                        !isSelected && selectedCycleIds.length >= 5
                          ? 'cursor-not-allowed opacity-50'
                          : 'cursor-pointer'
                      }`}
                      disabled={!isSelected && selectedCycleIds.length >= 5}
                    >
                      {cycle.name}
                      <span className="ml-1.5 text-xs opacity-70">
                        {formatDate(cycle.endsAt)}
                      </span>
                    </button>
                  )
                })}
              </div>

              {selectedCycleIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-muted-foreground">Selected:</span>
                  {selectedCycleIds.map((id) => {
                    const cycle = closedCycles.find((c) => c.id === id)
                    return (
                      <Badge key={id} variant="secondary" className="gap-1">
                        {cycle?.name ?? id}
                        <button
                          type="button"
                          onClick={() => removeCycle(id)}
                          className="ml-0.5 rounded-full hover:bg-muted-foreground/20"
                        >
                          <X className="size-3" />
                        </button>
                      </Badge>
                    )
                  })}
                  {selectedCycleIds.length < 2 && (
                    <span className="text-xs text-muted-foreground">
                      (select at least {2 - selectedCycleIds.length} more)
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Comparison charts */}
      {selectedCycleIds.length < 2 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <GitCompare className="mx-auto mb-3 size-10 text-muted-foreground" />
            <p className="text-muted-foreground">
              Select at least 2 completed cycles above to compare feedback scores.
            </p>
          </CardContent>
        </Card>
      ) : compareLoading ? (
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-48" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-[400px] w-full" />
          </CardContent>
        </Card>
      ) : compareError ? (
        <Card>
          <CardContent className="py-8 text-center">
            <p className="text-muted-foreground">
              {(compareError as Error).message?.includes('MIN_RESPONSES_NOT_MET')
                ? 'Not enough responses yet (minimum 3 required per cycle)'
                : (compareError as Error).message?.includes('PLAN_LIMIT_EXCEEDED')
                  ? 'Comparison is not available on your current plan. Please upgrade to access this feature.'
                  : 'Unable to load comparison data.'}
            </p>
          </CardContent>
        </Card>
      ) : compareData ? (
        <Card>
          <CardContent className="pt-6">
            <Tabs value={activeTab} onValueChange={(val) => { if (val != null) setActiveTab(String(val)) }}>
              <TabsList>
                <TabsTrigger value="radar">
                  <Radar className="mr-1 size-4" />
                  Radar Overlay
                </TabsTrigger>
                <TabsTrigger value="bar">
                  <BarChart3 className="mr-1 size-4" />
                  Grouped Bar
                </TabsTrigger>
                <TabsTrigger value="trend">
                  <TrendingUp className="mr-1 size-4" />
                  Trend Line
                </TabsTrigger>
              </TabsList>

              <TabsContent value="radar" className="mt-4">
                <RadarOverlayChart data={compareData} />
              </TabsContent>

              <TabsContent value="bar" className="mt-4">
                <GroupedBarChart data={compareData} />
              </TabsContent>

              <TabsContent value="trend" className="mt-4">
                <TrendLineChart data={compareData} />
              </TabsContent>
            </Tabs>

            {/* Delta summary */}
            {Object.keys(compareData.delta).length > 0 && (
              <div className="mt-6 border-t pt-4">
                <h3 className="mb-3 text-sm font-semibold">
                  Change (First → Last Cycle)
                </h3>
                <div className="flex flex-wrap gap-3">
                  {Object.entries(compareData.delta).map(([dim, value]) => (
                    <div
                      key={dim}
                      className="flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm"
                    >
                      <span>{DIMENSION_LABELS[dim] ?? dim}</span>
                      <span
                        className={
                          value > 0
                            ? 'font-medium text-green-600'
                            : value < 0
                              ? 'font-medium text-red-600'
                              : 'text-muted-foreground'
                        }
                      >
                        {value > 0 ? '+' : ''}
                        {value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
