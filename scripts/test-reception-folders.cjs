const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const vm = require('node:vm');
const source = fs.readFileSync('components/office/OfficeDashboard.tsx','utf8');
const tree = ts.createSourceFile('dashboard.tsx',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
let privatePlayers = 0;
function walk(node) {
  if (ts.isJsxSelfClosingElement(node) && node.tagName.getText(tree)==='OfficeVideo') {
    const attrs=node.attributes.properties.map(p=>p.name?.getText(tree));
    assert.ok(!attrs.includes('available'),'Reception must not use availability-gated public playback');
    assert.ok(attrs.includes('roomId'));
    privatePlayers++;
  }
  ts.forEachChild(node,walk);
}
walk(tree);
assert.equal(privatePlayers,2,'card and drawer both use authenticated playback');
const handler=source.match(/onClick=\{\(\) => \{ setFolder\(status\);[^}]+\}\}/);
assert.ok(handler,'folder switch handler exists');
for(const status of ['ALL','AVAILABLE','EXPIRED','RENTED']) {
  const state={};
  vm.runInNewContext('('+handler[0].slice(9,-1)+')()',{
    status,
    setFolder:v=>state.folder=v,setPage:v=>state.page=v,
    setLocationFilter:v=>state.location=v,setTypeFilter:v=>state.type=v,
    setPriceFilter:v=>state.price=v,setPreviewRoomId:v=>state.preview=v
  });
  assert.deepEqual(state,{folder:status,page:0,location:'',type:'',price:'',preview:null});
}
console.log('PASS Reception private playback and all four folder filter resets');

// Reception must reuse the existing Daily Tasks workflow and role-based API selection.
assert.match(source,/import DailyStaffTasks from ['"]@\/components\/staff\/DailyStaffTasks['"]/);
assert.match(source,/\['daily-task','Daily Task',CalendarDays\]/);
assert.match(source,/tab==='daily-task' && <DailyStaffTasks admin=\{access\.isAdmin\}\/>/);
assert.match(source,/['"]daily-task['"]\]\.includes\(params\.get\('tab'\)/);
const taskUi = fs.readFileSync('components/staff/DailyStaffTasks.tsx','utf8');
assert.match(taskUi,/admin \? staffTasksService\.listAdmin\(range\.start, profileFilter, range\.end\) : staffTasksService\.listMine\(range\.start, range\.end\)/);
assert.match(taskUi,/staffTasksService\.close\(/);
assert.match(taskUi,/mutationFn: staffTasksService\.review/);
console.log('PASS Reception Daily Task uses shared assignment, staff self-view, close and admin review workflow');

const bsHelperSource=fs.readFileSync('lib/bs-demand-period.ts','utf8');
const bsJS=ts.transpileModule(bsHelperSource,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
const bsExports={};
const bsSandbox={exports:bsExports,require,Date,Intl};
vm.runInNewContext(bsJS,bsSandbox);
const b=bsSandbox.exports;
assert.equal(b.todayBs(new Date('2026-12-29T18:14:59Z')),'2083/09/14');
assert.equal(b.todayBs(new Date('2026-12-29T18:15:00Z')),'2083/09/15');
assert.equal(b.bsToAd('2083/09/12'),'2026-12-27');
assert.equal(b.adToBs('2026-12-27'),'2083/09/12');
assert.equal(b.daysInBsMonth(2083,9),30);
assert.equal(b.bsDate(2083,9,32),'2083/09/30');
assert.equal(b.demandPeriodPrefix('daily','2083/09/12'),'2083/09/12');
assert.equal(b.demandPeriodPrefix('monthly','2083/09/12'),'2083/09');
assert.equal(b.demandPeriodPrefix('yearly','2083/09/12'),'2083');
assert.equal(b.demandPeriodPrefix('all','2083/09/12'),'');
assert.equal(b.bsTaskRange('monthly','2083/09/12').start,b.bsToAd('2083/09/01'));
assert.equal(b.bsTaskRange('monthly','2083/09/12').end,b.bsToAd('2083/09/30'));
assert.equal(b.bsTaskRange('yearly','2083/09/12').start,b.bsToAd('2083/01/01'));
assert.equal(b.bsTaskRange('yearly','2083/09/12').end,b.bsToAd('2083/12/30'));
console.log('PASS Kathmandu B.S. calendar midnight, exact day/month/year scopes, and task AD range conversion');

const locationUi=fs.readFileSync('components/office/LocationDemand.tsx','utf8');
const toolbarUi=fs.readFileSync('components/office/BsReportToolbar.tsx','utf8');
assert.match(locationUi,/useState<DemandPeriod>\('monthly'\)/);
assert.match(locationUi,/<BsReportToolbar scope=\{scope\}/);
assert.match(locationUi,/demandPeriodPrefix\(scope,selectedDate\)/);
assert.match(taskUi,/<BsReportToolbar scope=\{scope\}/);
assert.match(taskUi,/bsTaskRange\(scope,selectedBs\)/);
assert.match(toolbarUi,/aria-label="B.S. months"/);
assert.match(toolbarUi,/NEPALI_MONTHS\.map\(m=><button/);
assert.match(toolbarUi,/onClick=\{\(\)=>changeDate\(year,m\.month,day\)\}/);
for(const scope of ['daily','monthly','yearly']) assert.ok(toolbarUi.includes("value:'"+scope+"'"));
for(const path of ['components/office/LocationDemand.tsx','components/staff/DailyStaffTasks.tsx','components/office/BsReportToolbar.tsx']){
  const parsed=ts.createSourceFile(path,fs.readFileSync(path,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
  assert.equal(parsed.parseDiagnostics.length,0,path+' must parse as TSX');
}
console.log('PASS compact shared reporting toolbar, full-month default, month tabs, and both report integrations');
