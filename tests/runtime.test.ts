import {beforeEach,describe,expect,it} from 'vitest';
import {signIn,signOut,getSession,requireRole,setScenario,assertWritable,writeEvent,getAudit,expireSession,modeEnabled,canVisit} from '@/lib/runtime';
describe('WEB-01/11/13/14 | synthetic runtime',()=>{
 beforeEach(()=>signOut());
 it('rejects patient, unrecognized mode and clinical configuration',()=>{expect(()=>signIn('patient')).toThrow();expect(modeEnabled('clinical')).toBe(false);expect(modeEnabled('')).toBe(false)});
 it('expires and clears access',()=>{signIn('research_nurse');expireSession();expect(getSession()).toBeNull();expect(()=>requireRole('research_nurse')).toThrow()});
 it('separates administration, operational reporting and clinical permission',()=>{signIn('administrator');expect(()=>requireRole('research_nurse')).toThrow();expect(canVisit('technical_support','ward')).toBe(false);expect(canVisit('data_manager','reports')).toBe(true)});
 it('retains confirmed events across failed writes and resets on logout',()=>{signIn('surgeon');writeEvent('alert','a','acknowledge');setScenario('offline');expect(()=>assertWritable()).toThrow();expect(getAudit('alert','a')).toHaveLength(1);signOut();signIn('surgeon');expect(getAudit('alert','a')).toHaveLength(0)});
});
