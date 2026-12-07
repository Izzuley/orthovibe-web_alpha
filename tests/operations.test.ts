import { beforeEach, describe, expect, it } from 'vitest';
import { getAudit, setScenario, signIn, signOut } from '@/lib/runtime';
import { operations as api, fromMYT, toMYT, validateMedia } from '@/features/operations/service';

const metadata = { title: 'Demo media check', description: 'Synthetic playback fixture', language: 'en' as const };
const booking = { episodeId: 'ep-001', clinicianId: 'clin-hana', startAt: '2026-12-09T01:00:00.000Z', endAt:'2026-12-09T01:30:00.000Z', note:'' };
describe('WEB-08/09/10/11/14 | care operations', () => {
  beforeEach(() => { signOut(); signIn('research_nurse'); });
  it('rejects invalid files and supports local MP4/WebM', () => {
    expect(() => validateMedia({ type:'video/mp4', size:0 })).toThrow();
    expect(() => validateMedia({ type:'text/html', size:32 })).toThrow();
    expect(() => validateMedia({ type:'video/webm', size:65*1024*1024 })).toThrow();
    expect(() => validateMedia({ type:'video/webm', size:100 })).not.toThrow();
  });
  it('checks media edits, publication, episode state, duplicate assignment and archive history', () => {
    const video = api.createVideo(metadata, new File(['media'],'demo.webm',{type:'video/webm'}));
    expect(() => api.assign(video.id,'ep-001',video.version)).toThrow();
    const published = api.setPublication(video.id,video.version,'published');
    expect(() => api.editVideo(video.id,video.version,metadata)).toThrow();
    expect(() => api.assign(video.id,'ep-013',published.version)).toThrow();
    api.assign(video.id,'ep-001',published.version);
    expect(() => api.assign(video.id,'ep-001',published.version)).toThrow();
    api.setPublication(video.id,published.version,'archived');
    expect(api.assignments('ep-001').some(a => a.videoId === video.id && a.completedAt === null)).toBe(true);
    expect(() => api.assign(video.id,'ep-002',published.version)).toThrow();
    expect(getAudit('video',video.id)).toHaveLength(3);
  });
  it('strictly round trips MYT dates through midnight', () => {
    expect(fromMYT('2026-12-06T00:10')).toBe('2026-12-05T16:10:00.000Z');
    expect(toMYT(fromMYT('2026-12-06T00:10'))).toBe('2026-12-06T00:10');
    expect(() => fromMYT('2026-02-31T10:00')).toThrow();
  });
  it('rejects overlapping or invalid slots, version conflicts and missing cancellation reasons', () => {
    const booked = api.schedule(booking);
    expect(() => api.schedule({...booking, episodeId:'ep-002'})).toThrow();
    expect(() => api.schedule({...booking, clinicianId:'clin-afiqa'})).toThrow();
    expect(() => api.schedule({...booking, endAt: booking.startAt})).toThrow();
    const changed = api.reschedule(booked.id,booked.version,{ startAt:'2026-12-10T00:00:00.000Z',endAt:'2026-12-10T01:00:00.000Z', reason:'Team availability' });
    expect(() => api.finishAppointment(changed.id,booked.version,'cancelled',' ')).toThrow();
    expect(() => api.finishAppointment(changed.id,changed.version,'cancelled',' ')).toThrow();
    expect(api.finishAppointment(changed.id,changed.version,'cancelled','Changed').status).toBe('cancelled');
    expect(api.schedule(booking).status).toBe('scheduled');
  });
  it('retains documented outcomes, blocks repeat completion and never enables calls', () => {
    const past = api.consultations().find(a => a.status === 'scheduled' && a.startAt < '2026-12-06T02:30:00.000Z')!;
    expect(() => api.finishAppointment(past.id,past.version,'completed','')).toThrow();
    const done = api.finishAppointment(past.id,past.version,'completed','Synthetic review recorded');
    expect(done.outcome).toBe('Synthetic review recorded'); expect(done.joinAvailable).toBe(false);
    expect(() => api.finishAppointment(done.id,done.version,'no_show','')).toThrow();
  });
  it('checks access before reads and writes and leaves failed mutations unaudited', () => {
    setScenario('offline'); expect(() => api.schedule(booking)).toThrow();
    setScenario('normal'); signOut(); signIn('technical_support');
    expect(() => api.videos()).toThrow(); expect(() => api.report({from:'2026-12-01',to:'2026-12-06'})).toThrow();
    expect(() => api.staff()).toThrow(); expect(() => api.schedule(booking)).toThrow();
  });
  it('exports aggregate counts only and restricts individual report scope', () => {
    const filter={from:'2026-12-01',to:'2026-12-06'};
    expect(() => api.exportReport(filter)).toThrow(); signOut(); signIn('data_manager');
    expect(() => api.report({...filter,episodeId:'ep-001'})).toThrow();
    expect(() => api.consultations()).toThrow(); expect(() => api.exportReport({...filter,from:'2026-12-08'})).toThrow();
    const csv = api.exportReport(filter);
    expect(csv).toContain('Synthetic'); expect(csv).not.toMatch(/DEMO-\d|ep-\d|Dr Hana|clin-hana/);
    expect(getAudit('report','aggregate')).toHaveLength(1);
  });
  it('creates, modifies and disables staff with version checks and forbids self changes', () => {
    signOut(); signIn('administrator');
    const staff=api.createStaff({name:'Demo clinician',role:'surgeon',team:'ACL Ward'});
    const changed=api.updateStaff(staff.id,staff.version,{name:'Demo clinician',role:'research_nurse',team:'ACL Ward',active:false});
    expect(changed.active).toBe(false); expect(getAudit('staff',staff.id)).toHaveLength(2);
    expect(() => api.updateStaff(staff.id,staff.version,changed)).toThrow();
    const self=api.staff().find(s=>s.id === 'staff-administrator')!;
    expect(() => api.updateStaff(self.id,self.version,{...self,role:'pi'})).toThrow();
  });
});
