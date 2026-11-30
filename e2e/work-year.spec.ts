import { expect, test, type Page } from '@playwright/test'
import { build } from 'esbuild'
import { readFile } from 'node:fs/promises'

let script: string
let styles: string
test.beforeAll(async () => {
  const result = await build({ stdin: { resolveDir: process.cwd(), loader: 'tsx', contents: `
    import React, { useEffect, useState } from 'react'
    import { createRoot } from 'react-dom/client'
    import { WorkYearProvider } from './src/renderer/context/WorkYearProvider'
    import { useWorkYear } from './src/renderer/context/WorkYearContext'
    import { ToastProvider } from './src/renderer/context/ToastContext'
    import WorkYearWidget from './src/renderer/components/layout/WorkYearWidget'
    import { AppSidebar } from './src/renderer/components/layout/AppSidebar'
    import WorkYearSettings from './src/renderer/views/Settings/components/WorkYearSettings'
    import { YearEndPane } from './src/renderer/views/Settings/panes/YearEndPane'
    import BudgetsView from './src/renderer/views/Budgets/BudgetsView'
    import BookingsPlusView from './src/renderer/views/BookingsPlus/BookingsPlusView'
    import DashboardPlusView from './src/renderer/views/DashboardPlus/DashboardPlusView'
    import FilterTotals from './src/renderer/views/Journal/components/FilterTotals'
    import { SidebarAccounts } from './src/renderer/components/layout/SidebarAccounts'
    import ReportCurrentBalances from './src/renderer/components/reports/ReportCurrentBalances'
    import { workYearRange } from './src/renderer/utils/workYear'
    const listeners = new Set()
    window.org = 'one'; window.requests = []; window.savedBudgets = []; window.failSave = false; window.failRead = false
    const notify = () => {}
    const rows = [2025, 2026].map((year, i) => ({ id: i+1, date: year+'-06-15', type: 'IN', sphere: 'IDEELL', voucherNo: 'IN-'+year, grossAmount: 100, description: 'Buchung '+year, tags: [] }))
    const budgets = [2025, 2026].map((year, i) => ({ id: i+1, year, name: 'Plan '+year, sphere:'IDEELL', amountPlanned:500, isArchived:0 }))
    const select = p => rows.filter(row => (!p.from || row.date >= p.from) && (!p.to || row.date <= p.to))
    window.switchOrg = id => { window.org = id; listeners.forEach(fn => fn()) }
    window.api = {
      app: { version: async () => ({version:'test'}), dashboardSnapshot:async()=>({organization:{},openings:[],members:{active:0,total:0,new:0,paused:0},tasks:{dueMembershipFees:{dueMembers:0}},invoices:{open:{remaining:0,count:0},overdue:{remaining:0,count:0},dueSoon:{count:0}}}) },
      organizations: { active: async () => ({organization:{id:window.org}}), onSwitched: fn => { listeners.add(fn); return () => listeners.delete(fn) } },
      classifications: { primary: {list: async () => ({profile:window.org === 'club' ? 'NONPROFIT' : 'GENERAL', values:[]})} },
      settings: { get: async ({key}) => {if(window.failRead && key==='ui.workYearSettings') throw new Error('Laden fehlgeschlagen');return {value:JSON.parse(localStorage.getItem(window.org+':'+key)||'null')}}, set: async ({key,value}) => {if(window.failSave) throw new Error('Speichern fehlgeschlagen');localStorage.setItem(window.org+':'+key,JSON.stringify(value));return {ok:true}} },
      vouchers: { list: async p => {window.requests.push({kind:'bookings',...p});const filtered=select(p);return {rows:filtered,total:filtered.length}} },
      reimbursements: {linkedVoucherIds:async()=>[]},
      budgets: {list: async p => {window.requests.push({kind:'budgets',...p});return {rows:budgets.filter(b=>!p.year||b.year===p.year)}}, usage:async()=>({planned:500,inflow:100,spent:20,monthly:[]}), upsert:async p=>{window.savedBudgets.push(p);return{id:3}}},
      reports: {years:async()=>({years:[2025,2026]}),summary:async p=>({byType:[{key:'IN',gross:select(p).length*100}],totals:{gross:select(p).length*100}}),cashBalance:async p=>{window.requests.push({kind:'balance',...p});const balance=700+select({from:p.movementsFrom,to:p.to}).length*100;return {BAR:0,BANK:balance,accounts:[{id:1,name:'Bank',balance}]}},monthly:async p=>({buckets:[{month:'2025-06',gross:p.type==='OUT'?-50:100},{month:'2026-06',gross:p.type==='OUT'?-50:200}].filter(row=>row.month<=p.to.slice(0,7)&&(!p.from||row.month>=p.from.slice(0,7)))})},
      yearEnd:{status:async()=>({closedUntil:null}),preview:async({year})=>({year,from:year+'-01-01',to:year+'-12-31',totals:{inGross:100,outGross:0}})}
    }
    function Harness() {
      const workYear = useWorkYear()
      const [view,setView] = useState('Buchungen'), [collapsed,setCollapsed] = useState(false)
      const [calendar,setCalendar] = useState({month:'2026-06',from:'',to:''})
      const [filters,setFilters] = useState({}), [revision,setRevision] = useState(0)
      const top = new URLSearchParams(location.search).has('top')
      useEffect(()=>{const range=workYearRange(workYear.activeYear);setFilters(range);setCalendar({month:(workYear.activeYear||2026)+'-06',...range});setRevision(n=>n+1)},[workYear.activeYear])
      return <div className={'app-root-grid '+(top?'app-root-grid--top':'app-root-grid--side')}>
        <header className={'app-header '+(top?'app-header-top':'app-header-left')}><div className="app-header__left"><span>Testorganisation</span>{top&&<WorkYearWidget top onYearEnd={()=>setView('yearEnd')}/>}</div></header>
        {!top&&<AppSidebar collapsed={collapsed} onToggleCollapse={()=>setCollapsed(v=>!v)} activePage={view} onNavigate={setView} navIconColorMode="color" items={[{key:'Buchungen',label:'Buchungen'},{key:'Budgets',label:'Budgets'},{key:'Einstellungen',label:'Einstellungen',group:'system'}]} workYearControl={small=><WorkYearWidget collapsed={small} onYearEnd={()=>setView('yearEnd')}/>}/>}
        <main className="app-main">
          <WorkYearSettings />
          <output id="scope">{workYear.activeYear||'all'}</output>
          <button id="budgets" onClick={()=>setView('Budgets')}>Budgetliste</button>
          <button id="dashboard" onClick={()=>setView('Dashboard')}>Dashboard öffnen</button>
          <button id="balances" onClick={()=>setView('balances')}>Weitere Bestände</button>
          {view==='balances'&&<><FilterTotals paymentAccounts={[]} {...workYearRange(workYear.activeYear)} /><SidebarAccounts onSelect={()=>{}} /><ReportCurrentBalances paymentAccounts={[]} refreshKey={0}/></>}
          {view==='Buchungen'&&<BookingsPlusView showCreationActions={false} yearsAvail={[2025,2026]} calendarSelection={calendar} onCalendarSelectionChange={setCalendar} externalFilters={filters} jumpRevision={revision} onFilterChange={(key,value)=>setFilters(old=>({...old,[key]:value}))} fmtDate={v=>v} onNewBooking={()=>{}} onEditBooking={()=>{}} onNewInvoice={()=>{}} onReviewInvoice={()=>{}} notify={notify} paymentAccounts={[{id:1,name:'Bank',kind:'BANK'}]} budgets={[]} earmarks={[]} tagDefs={[]} generalProfile allowVoucherDeletion={false}/>}
          {view==='Budgets'&&<BudgetsView onGoToBookings={()=>setView('Buchungen')} notify={notify}/>}
          {view==='yearEnd'&&<YearEndPane notify={notify} bumpDataVersion={()=>{}}/>}
          {view==='Dashboard'&&<DashboardPlusView today="2026-11-30" generalProfile membersEnabled={false} onTaskNavigate={()=>{}} onGoToBookings={()=>{}} onGoToInvoices={()=>{}} onGoToMembers={()=>{}} onGoToBudgets={()=>{}} onGoToBindings={()=>{}} onGoToAI={()=>{}} onGoToVoucher={()=>{}}/>}
        </main>
      </div>
    }
    createRoot(document.getElementById('root')).render(<ToastProvider><WorkYearProvider><Harness/></WorkYearProvider></ToastProvider>)
  ` }, bundle: true, write: false, platform: 'browser', jsx: 'automatic', loader: { '.css': 'empty', '.md': 'text' }, define: { 'process.env.NODE_ENV': '"production"' }, plugins: [{ name: 'unused-widgets', setup(build) {
    build.onResolve({ filter: /\/(AttachmentsModal|VoucherInfoModal|InvoiceBatchControl|ReceiptThumbnail|RecentBookingsDropdown|DashboardTasks|DashboardInsights|DashboardAssistant|StackedMonthlyCard)$/ }, args => ({ path: args.path, namespace: 'stub' }))
    build.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export default function Widget(){return null}', loader: 'js' }))
  } }] })
  script = result.outputFiles[0].text
  styles = (await Promise.all(['src/renderer/styles.css','src/renderer/components/layout/sidebar.css','src/renderer/components/layout/workYearWidget.css','src/renderer/views/BookingsPlus/bookingsPlus.css','src/renderer/views/DashboardPlus/dashboardPlus.css','src/renderer/components/booking/bookingTable.css'].map(path => readFile(path,'utf8')))).join('\n')
})

async function mount(page: Page, top = false) {
  await page.setViewportSize({ width: 1440, height: 950 })
  await page.route('http://workyear.test/**', route => route.fulfill({ contentType: 'text/html', body: '<html data-theme="dark"><body><div id="root"></div></body></html>' }))
  await page.goto(`http://workyear.test/${top ? '?top=1' : ''}`)
  await page.addStyleTag({ content: styles }); await page.addScriptTag({ content: script })
  await expect(page.locator('#scope')).toHaveText('all')
}
async function enable(page: Page) {
  await page.getByRole('switch', { name: 'Mit getrennten Arbeitsjahren arbeiten' }).check()
  await expect(page.locator('.work-year-widget')).toBeVisible()
}
async function chooseYear(page: Page, year: number) {
  await page.locator('.work-year-widget').click()
  await page.getByRole('dialog', { name: 'Arbeitsjahr auswählen' }).getByRole('combobox').selectOption(String(year))
  await expect(page.locator('#scope')).toHaveText(String(year))
  await page.keyboard.press('Escape')
}

test('working years scope movements and persist; all-years restores history', async ({ page }) => {
  await mount(page)
  await expect(page.locator('.work-year-widget')).toHaveCount(0)
  await expect(page.locator('.bp-row')).toHaveCount(2)
  await enable(page); await chooseYear(page, 2025)
  await expect(page.locator('.bp-row')).toHaveCount(1)
  await expect(page.locator('.bp-row')).toContainText('Buchung 2025')
  await expect(page.locator('.bp-totals')).toContainText('800,00')
  await page.reload(); await page.addStyleTag({ content: styles }); await page.addScriptTag({ content: script })
  await expect(page.locator('#scope')).toHaveText('2025')
  await page.locator('.work-year-widget').click()
  await page.getByRole('switch', { name: 'Alle Jahre anzeigen' }).check()
  await expect(page.locator('#scope')).toHaveText('all')
  await page.keyboard.press('Escape')
  await expect(page.locator('.bp-row')).toHaveCount(2)
  await expect(page.locator('.bp-totals')).toContainText('900,00')
})

test('balance preference excludes 2025 in all account views and survives reload', async ({ page }) => {
  await mount(page); await enable(page); await chooseYear(page, 2026)
  const prior = page.getByRole('switch', { name: 'Kontobewegungen früherer Jahre einbeziehen' })
  await expect(prior).not.toBeChecked()
  await expect(page.locator('.bp-totals')).toContainText('800,00')
  await prior.check()
  await expect(page.locator('.bp-totals')).toContainText('900,00')
  await page.reload(); await page.addStyleTag({ content: styles }); await page.addScriptTag({ content: script })
  await expect(prior).toBeChecked()
  await expect(page.locator('.bp-totals')).toContainText('900,00')
  await prior.uncheck()
  await page.locator('#balances').click()
  const classic = page.locator('.filter-totals-stat--balance')
  const sidebar = page.locator('.sidebar-accounts-caption')
  const report = page.locator('.report-current-total')
  for (const balance of [classic, sidebar, report]) await expect(balance).toContainText('800,00')
  await classic.focus()
  await expect(page.getByRole('tooltip')).toContainText('Kontobewegungen ab 1.1.2026 bis zum Stichtag')
  await prior.check()
  for (const balance of [classic, sidebar, report]) await expect(balance).toContainText('900,00')
})

test('preferences remain isolated across organizations and save errors keep the previous year', async ({ page }) => {
  await mount(page); await enable(page); await chooseYear(page, 2025)
  await page.evaluate(() => { (window as any).failSave = true })
  await page.locator('.work-year-widget').click()
  await page.getByRole('dialog', { name: 'Arbeitsjahr auswählen' }).getByRole('combobox').selectOption('2026')
  await expect(page.getByRole('alert')).toContainText('Speichern fehlgeschlagen')
  await expect(page.locator('#scope')).toHaveText('2025')
  await page.evaluate(() => { (window as any).failSave = false; (window as any).switchOrg('two') })
  await expect(page.locator('#scope')).toHaveText('all')
  await expect(page.locator('.work-year-widget')).toHaveCount(0)
  await page.evaluate(() => (window as any).switchOrg('one'))
  await expect(page.locator('#scope')).toHaveText('2025')
  await page.evaluate(() => (window as any).switchOrg('club'))
  await expect(page.locator('#scope')).toHaveText('all')
  await expect(page.getByRole('switch', { name: 'Mit getrennten Arbeitsjahren arbeiten' })).toHaveCount(0)
})

test('budget templates create a new plan and year-end opens the selected year', async ({ page }) => {
  await mount(page); await enable(page); await chooseYear(page, 2026)
  await page.locator('#budgets').click()
  await expect(page.getByRole('rowheader', { name: 'Plan 2026' })).toBeVisible()
  await expect(page.getByRole('rowheader', { name: 'Plan 2025' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Aus Vorjahr übernehmen…' }).click()
  await page.getByRole('button', { name: 'Plan 2025', exact: true }).click()
  await expect(page.locator('#budget-year')).toHaveValue('2026')
  await expect(page.locator('#budget-amount')).toHaveValue('0')
  await page.keyboard.press('Escape')
  await page.locator('.work-year-widget').click()
  await page.getByRole('button', { name: 'Jahresabschluss öffnen' }).click()
  await expect(page.getByRole('heading', { name: 'Jahresabschluss', exact: true })).toBeVisible()
  await expect(page.getByText('Zeitraum: 2026-01-01 – 2026-12-31')).toBeVisible()
  expect(await page.evaluate(() => (window as any).savedBudgets)).toEqual([])
})

test('collapsed sidebar and top navigation expose a fully visible keyboard-operable widget', async ({ page }, info) => {
  await mount(page); await enable(page)
  await page.locator('.work-year-widget').click()
  const triggerBox = await page.locator('.work-year-widget').boundingBox()
  const panelBox = await page.locator('.work-year-panel').boundingBox()
  expect(panelBox!.y).toBeCloseTo(triggerBox!.y + triggerBox!.height + 8, 0)
  expect(Math.abs(panelBox!.x - triggerBox!.x)).toBeLessThanOrEqual(4)
  await page.screenshot({ path: info.outputPath('work-year-expanded.png') })
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Seitenleiste einklappen', exact: true }).click()
  await page.locator('.work-year-widget').focus(); await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: 'Arbeitsjahr auswählen' }).getByRole('combobox')).toBeFocused()
  await page.setViewportSize({ width: 390, height: 600 })
  await expect.poll(async () => { const box = await page.locator('.work-year-panel').boundingBox(); return !!box && box.x >= 0 && box.y >= 0 && box.x + box.width <= 390 && box.y + box.height <= 600 }).toBe(true)
  await page.screenshot({ path: info.outputPath('work-year-sidebar.png') })
  await page.keyboard.press('Escape')
  await expect(page.locator('.work-year-widget')).toBeFocused()
  await page.evaluate(() => localStorage.clear())
  await mount(page, true); await enable(page)
  await page.locator('.work-year-widget').click()
  await expect(page.getByRole('dialog', { name: 'Arbeitsjahr auswählen' })).toBeVisible()
  await page.screenshot({ path: info.outputPath('work-year-top.png') })
})

test('dashboard excludes previous-year movements by default and can include them', async ({ page }) => {
  await mount(page); await enable(page); await chooseYear(page, 2026)
  await page.locator('#dashboard').click()
  await expect(page.locator('.dp-balance-value')).toContainText('800,00')
  await expect(page.locator('.dp-chart-summary')).toContainText('200,00')
  await expect(page.locator('.dp-chart-summary')).toContainText('Arbeitsjahr 2026')
  await expect(page.locator('.dp-month[aria-label*="2025"]')).toHaveCount(0)
  await expect(page.locator('.dp-balance-targets button').first()).toHaveAttribute('aria-label', /Januar 2026: Bestand 0,00/)
  await page.getByRole('switch', { name: 'Kontobewegungen früherer Jahre einbeziehen' }).check()
  await expect(page.locator('.dp-balance-value')).toContainText('900,00')
  await expect(page.locator('.dp-balance-targets button').first()).toHaveAttribute('aria-label', /Januar 2026: Bestand 50,00/)
})

test('a failed background reload preserves the active year and an unsaved budget', async ({ page }) => {
  await mount(page); await enable(page); await chooseYear(page, 2026)
  await page.locator('#budgets').click()
  await page.getByRole('button', { name: 'Neu', exact: true }).click()
  await page.locator('#budget-name').fill('Ungespeicherter Plan')
  await page.locator('#budget-amount').fill('123')
  await page.evaluate(() => { (window as any).failRead = true; window.dispatchEvent(new Event('data-changed:settings')) })
  await expect(page.getByRole('alert')).toContainText('Arbeitsjahr konnte nicht geladen werden')
  await expect(page.locator('#scope')).toHaveText('2026')
  await expect(page.locator('#budget-name')).toHaveValue('Ungespeicherter Plan')
  await expect(page.locator('#budget-amount')).toHaveValue('123')
})
