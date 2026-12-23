import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { listAdminTests, createAdminTest, verifyAdminTest, clearAdminTests } from '@/lib/admin-testing.functions';
import { RulesPage } from '@/components/rules/RulesPage';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { ENTITLEMENTS, type Tier } from '@/lib/plan-limits';
import { toast } from 'sonner';
export function AdminTestSandbox() {
  const qc = useQueryClient();
  const list = useServerFn(listAdminTests), create = useServerFn(createAdminTest), verify = useServerFn(verifyAdminTest), clear = useServerFn(clearAdminTests);
  const tests = useQuery({ queryKey: ['admin-tests'], queryFn: () => list(), refetchInterval: 30000, retry: false });
  const [name, setName] = useState('Test customer'), [number, setNumber] = useState('TEST-1'), [codes, setCodes] = useState<Record<string, string>>({});
  const [session, setSession] = useState<string | null>(null), [tier, setTier] = useState<Tier>('trial');
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin-tests'] });
  const add = useMutation({ mutationFn: () => create({ data: { name, number } }), onSuccess: () => { refresh(); toast.success('Test user created'); }, onError: e => toast.error(e.message) });
  const enter = useMutation({ mutationFn: (id: string) => verify({ data: { id, code: codes[id] ?? '' } }), onSuccess: (_, id) => { setSession(id); refresh(); }, onError: e => toast.error(e.message) });
  const cleanup = useMutation({ mutationFn: () => clear(), onSuccess: () => { setSession(null); refresh(); qc.removeQueries({ queryKey: ['test-rules'] }); toast.success('Test users cleared'); }, onError: e => toast.error(e.message) });
  return <Card><CardContent className="space-y-4 p-4">
    <h2 className="text-lg font-semibold">Test user sandbox</h2>
    <p className="text-sm text-muted-foreground">Admin-only simulation with dummy channels. Codes do not sign in to Telegram or the public website. Tests expire after 15 minutes and are cleaned when this section opens.</p>
    {tests.data?.unavailable && <p role="status">Apply Oracle SQL 13 to enable test users and account deletion.</p>}
    {tests.isError && <p role="alert">Could not load tests. <Button variant="outline" onClick={() => tests.refetch()}>Retry tests</Button></p>}
    <div className="grid gap-2 sm:grid-cols-3"><Input aria-label="Test user name" value={name} onChange={e => setName(e.target.value)} /><Input aria-label="Test number" placeholder="TEST-1" value={number} onChange={e => setNumber(e.target.value)} /><Button disabled={add.isPending || !tests.data || tests.data.unavailable} onClick={() => add.mutate()}>Create test user</Button></div>
    <Button variant="outline" disabled={cleanup.isPending || !tests.data || tests.data.unavailable} onClick={() => { if (confirm('Delete all your dummy test users? Real users will not be changed.')) cleanup.mutate(); }}>Clear test users</Button>
    {tests.data?.tests.map(t => <div key={t.id} className="space-y-2 rounded-lg border p-3"><p className="font-medium">{t.name} · {t.test_number}</p>{t.code ? <><p className="text-sm">One-time test code: <strong>{t.code}</strong></p><div className="flex gap-2"><Input aria-label={`Test code for ${t.test_number}`} inputMode="numeric" maxLength={6} value={codes[t.id] ?? ''} onChange={e => setCodes(old => ({ ...old, [t.id]: e.target.value }))} /><Button disabled={enter.isPending} onClick={() => enter.mutate(t.id)}>Open test user</Button></div></> : <Button variant="outline" onClick={() => setSession(t.id)}>Return to test user</Button>}</div>)}
    {session && <div className="space-y-4 rounded-xl border p-3">
      <div className="flex items-center gap-2"><Select value={tier} onValueChange={v => setTier(v as Tier)}><SelectTrigger aria-label="Test user plan"><SelectValue /></SelectTrigger><SelectContent>{(['trial', 'pro', 'business', 'expired'] as const).map(t => <SelectItem key={t} value={t}>{ENTITLEMENTS[t].label}</SelectItem>)}</SelectContent></Select><Button variant="outline" onClick={() => setSession(null)}>Close test user</Button></div>
      <RulesPage key={session} sandbox={{ id: session, tier }} />
    </div>}
  </CardContent></Card>;
}
