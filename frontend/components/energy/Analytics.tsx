import ChartCard from '@/components/charts/ChartCard';
import { formatExact } from '@/lib/format';
import energy from '@/data/energy.json';
import { site, type ChartSpec, type Series, type SourceRecord } from '@/lib/site';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const mer = energy.sources.find((item) => item.id === 'eia_mer_total');
const inventorySource = energy.sources.find((item) => item.id === 'eia_860m');

function monthName(value: string): string {
  if (!value) return '';
  return MONTHS[Number(value) - 1] ?? value;
}

function at(points: { date: string; value: string }[], year: string): string {
  return points.find((point) => point.date === year)?.value ?? '';
}

function sourceRecord(id: string, title: string, url: string, seriesUrl: string, vintage: string, retrieved: string, sha: string): SourceRecord {
  return {
    id,
    publisher: 'U.S. Energy Information Administration',
    title,
    url,
    series_url: seriesUrl,
    retrieved_at: retrieved,
    sha256: sha,
    vintage,
  };
}

function lineSeries(
  id: string,
  name: string,
  units: string,
  points: { date: string; value: string }[],
  sourceId: string,
  notes: string,
  kind: Series['nominal_or_real'] = 'generation',
): Series {
  return {
    id,
    name,
    units,
    adjustment: 'annual',
    nominal_or_real: units === 'Percent' ? 'percent change' : kind,
    frequency: 'annual',
    source_id: sourceId,
    series_url: '',
    notes,
    points,
  };
}

function SourceNote({ href, children }: { href: string; children: string }) {
  return (
    <p className="mt-3 max-w-3xl text-sm text-fg-muted">
      {children}{' '}
      <a className="text-accent hover:underline" href={href}>
        {href.replace(/^https?:\/\//, '')}
      </a>
    </p>
  );
}

function ChartBlock({ chart, series, sources }: { chart: ChartSpec; series: Series[]; sources: SourceRecord[] }) {
  return (
    <div className="mt-8">
      <ChartCard
        chart={chart}
        series={series}
        terms={site.presidents.terms}
        presidentNote={site.presidents.note}
        sources={sources}
        catalogued={false}
      />
    </div>
  );
}

export default function EnergyAnalytics() {
  const generationUrl = mer && 'generation_url' in mer ? mer.generation_url : undefined;
  const smallScaleUrl = mer && 'small_scale_url' in mer ? mer.small_scale_url : undefined;
  const productionUrl = mer && 'production_url' in mer ? mer.production_url : undefined;
  const inventoryPage = inventorySource && 'page_url' in inventorySource ? inventorySource.page_url : undefined;
  if (!mer || !inventorySource || !generationUrl || !smallScaleUrl || !productionUrl || !inventoryPage) return null;
  const generation = energy.generation;
  const production = energy.production;
  const inventory = energy.inventory;
  const latest = generation.latest_year;
  const merVintage = `${mer.release} edition, released ${mer.release_date}`;
  const inventoryVintage = `${inventorySource.release} inventory, released ${inventorySource.release_date}`;
  const merRetrieved = mer.retrieved_at;
  const generationSource = sourceRecord(
    'eia_mer_generation',
    'Monthly Energy Review, Table 7.2a, electricity net generation',
    mer.url,
    generationUrl,
    merVintage,
    merRetrieved,
    mer.sha256,
  );
  const productionSource = sourceRecord(
    'eia_mer_production',
    'Monthly Energy Review, Table 1.1, total primary energy production',
    mer.url,
    productionUrl,
    merVintage,
    merRetrieved,
    mer.sha256,
  );
  const capacitySource = sourceRecord(
    'eia_860m_capacity',
    inventorySource.title,
    inventorySource.url,
    inventoryPage,
    inventoryVintage,
    inventorySource.retrieved_at,
    inventorySource.sha256,
  );
  const checked = (mer.checked_at ?? mer.retrieved_at).slice(0, 10);
  const seriesCheckNote =
    'series_match_committed_zip' in mer && mer.series_match_committed_zip
      ? ' These annual series were unchanged.'
      : ' This page uses the annual series in the checked bulk file.';
  const skippedNewer = 'skipped_newer_files' in inventorySource ? inventorySource.skipped_newer_files ?? [] : [];
  const generationNote =
    'Monthly Energy Review Table 7.2a, published annual values. Solar is TOTAL.SOETPUS, Electricity Net Generation From Solar, All Sectors. The total is TOTAL.ELETPUS. Small-scale solar is not included. Other is computed: the published total minus coal, natural gas, nuclear, conventional hydroelectric, wind, solar, and petroleum in years those series publish a number. Terawatthours equal million kilowatthours divided by 1,000, rounded half up to 3 decimals.';
  const yoyNote =
    'Computed from the Table 7.2a published total, TOTAL.ELETPUS. Not a series EIA publishes. Absolute change is this year minus the prior year. Percent is that change divided by the prior year, times 100. Rounded half up to 3 decimals.';
  const shareNote =
    'Computed from Table 7.2a. Each published source divided by the published total, times 100. Other uses the computed remainder. Rounded half up to 3 decimals.';
  const levelSeries = generation.sources.map((item) =>
    lineSeries(item.id, item.name, 'Terawatthours', item.twh, generationSource.id, ''),
  );
  const totalSeries = [
    lineSeries('eia_us_gen_total_twh', 'Total', 'Terawatthours', generation.total_twh, generationSource.id, ''),
  ];
  const yoyPercent = [
    lineSeries(
      'eia_us_gen_yoy_percent',
      'Change from the prior year',
      'Percent',
      generation.yoy.map((row) => ({ date: row.year, value: row.percent })),
      generationSource.id,
      '',
    ),
  ];
  const yoyTwh = [
    lineSeries(
      'eia_us_gen_yoy_twh',
      'Change from the prior year',
      'Terawatthours',
      generation.yoy.map((row) => ({ date: row.year, value: row.absolute_twh })),
      generationSource.id,
      '',
    ),
  ];
  const productionSeries = [
    lineSeries(
      'eia_us_primary_production',
      production.name,
      production.units,
      production.points,
      productionSource.id,
      'TOTAL.TEPRBUS. Annual. Trillion Btu.',
      'production',
    ),
  ];
  const addedSeries = inventory.capacity_added.chart.series.map((item) =>
    lineSeries(
      item.id,
      item.name,
      'MW',
      item.points,
      capacitySource.id,
      '',
      'capacity',
    ),
  );
  const retiredSeries = inventory.retirements.chart.series.map((item) =>
    lineSeries(
      `retired-${item.id}`,
      item.name,
      'MW',
      item.points,
      capacitySource.id,
      '',
      'capacity',
    ),
  );
  const yearsDesc = [...generation.total_million_kwh].reverse();
  const partial = new Set(inventory.partial_years);

  return (
    <div className="section-gap space-y-12 sm:space-y-20">
      <section>
        <h2>Electricity net generation, {latest}</h2>
        <p className="mt-4 max-w-3xl text-sm">
          Million kilowatthours are the EIA series. Terawatthours and percent are computed from those series.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-fg-muted">
              <tr>
                <th className="py-2 pr-4 font-medium">Source</th>
                <th className="py-2 pr-4 text-right font-medium">Million kilowatthours</th>
                <th className="py-2 pr-4 text-right font-medium">Terawatthours, computed</th>
                <th className="py-2 text-right font-medium">Percent, computed</th>
              </tr>
            </thead>
            <tbody>
              {generation.sources.map((item) => (
                <tr key={item.id} className="border-t border-border">
                  <td className="py-3 pr-4">{item.published ? item.name : `${item.name}, computed`}</td>
                  <td className="py-3 pr-4 text-right font-mono">{formatExact(at(item.million_kwh, latest))}</td>
                  <td className="py-3 pr-4 text-right font-mono">{formatExact(at(item.twh, latest))}</td>
                  <td className="py-3 text-right font-mono">{formatExact(at(item.share_percent, latest))}</td>
                </tr>
              ))}
              <tr className="border-t border-border">
                <td className="py-3 pr-4">Total</td>
                <td className="py-3 pr-4 text-right font-mono">{formatExact(at(generation.total_million_kwh, latest))}</td>
                <td className="py-3 pr-4 text-right font-mono">{formatExact(at(generation.total_twh, latest))}</td>
                <td className="py-3 text-right font-mono" />
              </tr>
            </tbody>
          </table>
        </div>
        <SourceNote href={generationUrl}>
          {`Source: U.S. Energy Information Administration, Monthly Energy Review Table 7.2a. Coal, natural gas, nuclear, conventional hydroelectric, wind, solar, petroleum, and the total are the published series. Other, terawatthours, and percent are computed from those series. Data vintage: ${merVintage}. Retrieved ${merRetrieved.slice(0, 10)}. Checked ${checked} against the bulk file then online.${seriesCheckNote}`}
        </SourceNote>
        <ChartBlock
          chart={{
            id: 'us-generation-twh',
            title: 'United States electricity net generation by source',
            page: 'energy',
            frequency: 'annual',
            shade: 'calendar',
            type: 'stacked',
            scale: 'absolute',
            series: levelSeries.map((item) => item.id),
            notes: generationNote,
          }}
          series={levelSeries}
          sources={[generationSource]}
        />
        <ChartBlock
          chart={{
            id: 'us-generation-total-twh',
            title: 'United States electricity net generation',
            page: 'energy',
            frequency: 'annual',
            shade: 'calendar',
            type: 'line',
            series: ['eia_us_gen_total_twh'],
            notes: generationNote,
          }}
          series={totalSeries}
          sources={[generationSource]}
        />
        <ChartBlock
          chart={{
            id: 'us-generation-shares-72a',
            title: 'Share of Table 7.2a net generation',
            page: 'energy',
            frequency: 'annual',
            shade: 'calendar',
            type: 'stacked',
            scale: 'percent',
            series: generation.sources.map((item) => `${item.id}-share`),
            notes: shareNote,
          }}
          series={generation.sources.map((item) =>
            lineSeries(
              `${item.id}-share`,
              item.published ? item.name : 'Other, computed',
              'Percent',
              item.share_percent,
              generationSource.id,
              '',
            ),
          )}
          sources={[generationSource]}
        />
      </section>

      <section>
        <h2>Small-scale solar photovoltaic generation</h2>
        <p className="mt-4 max-w-3xl text-sm">
          Published in Monthly Energy Review Table 10.6. This series is not included in the Table 7.2a total above.
          {` ${generation.small_scale_solar.million_kwh[generation.small_scale_solar.million_kwh.length - 1].date}: ${formatExact(generation.small_scale_solar.million_kwh[generation.small_scale_solar.million_kwh.length - 1].value)} million kilowatthours.`}
        </p>
        <SourceNote href={smallScaleUrl}>
          {`Source: U.S. Energy Information Administration, Monthly Energy Review Table 10.6, ${generation.small_scale_solar.series_id}. Data vintage: ${merVintage}. Retrieved ${merRetrieved.slice(0, 10)}.`}
        </SourceNote>
        <ChartBlock
          chart={{
            id: 'us-small-scale-solar',
            title: 'Small-scale solar photovoltaic generation',
            page: 'energy',
            frequency: 'annual',
            shade: 'calendar',
            type: 'line',
            series: ['eia_us_small_scale_solar'],
            notes: 'TOTAL.SOT7PUS, Small-Scale Solar Photovoltaic Generation, Total (All Sectors). Table 10.6. Million kilowatthours. Not included in Table 7.2a.',
          }}
          series={[
            lineSeries(
              'eia_us_small_scale_solar',
              generation.small_scale_solar.name,
              'Million kilowatthours',
              generation.small_scale_solar.million_kwh,
              'eia_mer_small_scale',
              '',
            ),
          ]}
          sources={[
            sourceRecord(
              'eia_mer_small_scale',
              'Monthly Energy Review, Table 10.6, small-scale solar photovoltaic generation',
              mer.url,
              smallScaleUrl,
              merVintage,
              merRetrieved,
              mer.sha256,
            ),
          ]}
        />
      </section>

      <section>
        <h2>Year over year change in net generation</h2>
        <p className="mt-4 max-w-3xl text-sm">{yoyNote}</p>
        <div className="mt-4 max-h-[32rem] overflow-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="sticky top-0 bg-surface text-fg-muted">
              <tr>
                <th className="py-2 pr-4 font-medium">Year</th>
                <th className="py-2 pr-4 text-right font-medium">Change, million kilowatthours</th>
                <th className="py-2 pr-4 text-right font-medium">Change, terawatthours</th>
                <th className="py-2 text-right font-medium">Percent</th>
              </tr>
            </thead>
            <tbody>
              {[...generation.yoy].reverse().map((row) => (
                <tr key={row.year} className="border-t border-border">
                  <td className="py-3 pr-4">{row.prior_year} to {row.year}</td>
                  <td className="py-3 pr-4 text-right font-mono">{formatExact(row.absolute_million_kwh)}</td>
                  <td className="py-3 pr-4 text-right font-mono">{formatExact(row.absolute_twh)}</td>
                  <td className="py-3 text-right font-mono">{formatExact(row.percent)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <SourceNote href={generationUrl}>
          {`Computed from Monthly Energy Review Table 7.2a. Data vintage: ${merVintage}. Retrieved ${merRetrieved.slice(0, 10)}.`}
        </SourceNote>
        <ChartBlock
          chart={{
            id: 'us-generation-yoy-twh',
            title: 'Change in net generation from the prior year',
            page: 'energy',
            frequency: 'annual',
            shade: 'calendar',
            type: 'line',
            series: ['eia_us_gen_yoy_twh'],
            notes: yoyNote,
          }}
          series={yoyTwh}
          sources={[generationSource]}
        />
        <ChartBlock
          chart={{
            id: 'us-generation-yoy-percent',
            title: 'Percent change in net generation from the prior year',
            page: 'energy',
            frequency: 'annual',
            shade: 'calendar',
            type: 'line',
            series: ['eia_us_gen_yoy_percent'],
            notes: yoyNote,
          }}
          series={yoyPercent}
          sources={[generationSource]}
        />
      </section>

      <section>
        <h2>Primary energy production</h2>
        <p className="mt-4 max-w-3xl text-sm">
          {production.latest_year}: {formatExact(production.points[production.points.length - 1].value)} trillion Btu.
        </p>
        <div className="mt-4 max-h-[32rem] overflow-auto">
          <table className="w-full min-w-[420px] text-left text-sm">
            <thead className="sticky top-0 bg-surface text-fg-muted">
              <tr>
                <th className="py-2 pr-4 font-medium">Year</th>
                <th className="py-2 text-right font-medium">Trillion Btu</th>
              </tr>
            </thead>
            <tbody>
              {[...production.points].reverse().map((point) => (
                <tr key={point.date} className="border-t border-border">
                  <td className="py-3 pr-4">{point.date}</td>
                  <td className="py-3 text-right font-mono">{formatExact(point.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <SourceNote href={productionUrl}>
          {`Source: U.S. Energy Information Administration, Monthly Energy Review Table 1.1, ${production.series_id}. Data vintage: ${merVintage}. Retrieved ${merRetrieved.slice(0, 10)}. Checked ${checked}.`}
        </SourceNote>
        <ChartBlock
          chart={{
            id: 'us-primary-energy-production',
            title: 'United States total primary energy production',
            page: 'energy',
            frequency: 'annual',
            shade: 'calendar',
            type: 'line',
            series: ['eia_us_primary_production'],
            notes: 'TOTAL.TEPRBUS. Annual. Trillion Btu.',
          }}
          series={productionSeries}
          sources={[productionSource]}
        />
      </section>

      <section>
        <h2>Generating capacity added</h2>
        <p className="mt-4 max-w-3xl text-sm">
          Sum of nameplate capacity on the Operating sheet, by the operating year EIA lists.
          Puerto Rico is on a separate sheet and is not included.
          A blank Technology cell is labeled Not reported.
          Generators that have retired are not on this sheet.
          {` ${inventory.inventory_year} is partial because the inventory is as of ${inventory.inventory_as_of}.`}
          {` Rows skipped for a missing nameplate or operating year: ${inventory.skipped_operating_rows}.`}
          {skippedNewer.length > 0
            ? ` EIA lists later monthly workbook links. Checked downloads that were not spreadsheets: ${skippedNewer.map((item) => item.url.split('/').pop()).join(', ')}. This page uses the ${inventorySource.release} workbook, the latest file that is a spreadsheet.`
            : ''}
        </p>
        <CapacityTable
          rows={inventory.capacity_added.from_2001}
          chartTechs={inventory.capacity_added.chart.technologies}
          otherByYear={otherLookup(inventory.capacity_added.chart.series)}
          partial={partial}
        />
        <SourceNote href={inventoryPage}>
          {`Source: U.S. Energy Information Administration, ${inventorySource.title}. Data vintage: ${inventoryVintage}. Retrieved ${inventorySource.retrieved_at.slice(0, 10)}. File: ${inventorySource.url}`}
        </SourceNote>
        <ChartBlock
          chart={{
            id: 'us-capacity-added',
            title: 'Nameplate capacity by operating year',
            page: 'energy',
            frequency: 'annual',
            shade: 'calendar',
            type: 'stacked',
            scale: 'absolute',
            series: addedSeries.map((item) => item.id),
            notes: 'Operating sheet, nameplate MW, operating year 2001 to the latest year in the file. Other technologies is computed as the sum of the remaining technologies.',
          }}
          series={addedSeries}
          sources={[capacitySource]}
        />
      </section>

      <section>
        <h2>Retirements</h2>
        <p className="mt-4 max-w-3xl text-sm">
          Sum of nameplate capacity on the Retired sheet, by retirement year.
          {` EIA lists retirements from ${inventory.retirement_year_min} to ${inventory.retirement_year_max} in this file.`}
          {` ${inventory.inventory_year} is partial because the inventory is as of ${inventory.inventory_as_of}.`}
          {` Rows skipped for a missing nameplate or retirement year: ${inventory.skipped_retired_rows}.`}
        </p>
        <CapacityTable
          rows={inventory.retirements.from_2001}
          chartTechs={inventory.retirements.chart.technologies}
          otherByYear={otherLookup(inventory.retirements.chart.series)}
          partial={partial}
        />
        <SourceNote href={inventoryPage}>
          {`Source: U.S. Energy Information Administration, ${inventory.retired_title}. Data vintage: ${inventoryVintage}. Retrieved ${inventorySource.retrieved_at.slice(0, 10)}.`}
        </SourceNote>
        <ChartBlock
          chart={{
            id: 'us-capacity-retired',
            title: 'Nameplate capacity by retirement year',
            page: 'energy',
            frequency: 'annual',
            shade: 'calendar',
            type: 'stacked',
            scale: 'absolute',
            series: retiredSeries.map((item) => item.id),
            notes: 'Retired sheet, nameplate MW, by retirement year. Other technologies is computed as the sum of the remaining technologies.',
          }}
          series={retiredSeries}
          sources={[capacitySource]}
        />
      </section>

      <section>
        <h2>Planned generators</h2>
        <p className="mt-4 max-w-3xl text-sm">
          {`Largest generators on the Planned sheet, by nameplate capacity. ${inventory.planned.top.length} rows are listed`}
          {inventory.planned.top_tie_at_cutoff ? ' because the last listed nameplate value is shared with the next row.' : '.'}
          {` Planned generators in the file: ${inventory.planned_generators}.`}
          {` Rows skipped for a missing nameplate: ${inventory.skipped_planned_rows}.`}
          {' Not reported means the Technology cell is blank. Canceled or postponed generators are a separate sheet and are not included.'}
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-sm">
            <thead className="text-fg-muted">
              <tr>
                <th className="py-2 pr-4 font-medium">Plant</th>
                <th className="py-2 pr-4 font-medium">Entity name</th>
                <th className="py-2 pr-4 font-medium">State</th>
                <th className="py-2 pr-4 font-medium">Technology</th>
                <th className="py-2 pr-4 text-right font-medium">MW</th>
                <th className="py-2 pr-4 font-medium">Planned operation</th>
                <th className="py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {inventory.planned.top.map((row) => (
                <tr key={`${row.plant_id}-${row.generator_id}`} className="border-t border-border align-top">
                  <td className="py-3 pr-4">
                    {row.plant_name}
                    <span className="mt-1 block text-xs text-fg-muted">Generator {row.generator_id}</span>
                  </td>
                  <td className="py-3 pr-4">{row.entity_name}</td>
                  <td className="py-3 pr-4">{row.state}</td>
                  <td className="py-3 pr-4">{row.technology}</td>
                  <td className="py-3 pr-4 text-right font-mono">{formatExact(row.nameplate_mw)}</td>
                  <td className="py-3 pr-4">
                    {monthName(row.planned_operation_month)} {row.planned_operation_year}
                  </td>
                  <td className="py-3">{row.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <h3 className="mt-10">Planned nameplate capacity by technology</h3>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[420px] text-left text-sm">
            <thead className="text-fg-muted">
              <tr>
                <th className="py-2 pr-4 font-medium">Technology</th>
                <th className="py-2 text-right font-medium">MW</th>
              </tr>
            </thead>
            <tbody>
              {inventory.planned.by_technology.map((row) => (
                <tr key={row.technology} className="border-t border-border">
                  <td className="py-3 pr-4">{row.technology}</td>
                  <td className="py-3 text-right font-mono">{formatExact(row.nameplate_mw)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <h3 className="mt-10">Planned nameplate capacity by expected year</h3>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[320px] text-left text-sm">
            <thead className="text-fg-muted">
              <tr>
                <th className="py-2 pr-4 font-medium">Year</th>
                <th className="py-2 text-right font-medium">MW</th>
              </tr>
            </thead>
            <tbody>
              {inventory.planned.by_year.map((row) => (
                <tr key={row.year} className="border-t border-border">
                  <td className="py-3 pr-4">
                    {row.year}
                    {partial.has(row.year) ? ' (partial)' : ''}
                  </td>
                  <td className="py-3 text-right font-mono">{formatExact(row.nameplate_mw)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <SourceNote href={inventorySource.url}>
          {`Source: U.S. Energy Information Administration, ${inventory.planned_title}. Data vintage: ${inventoryVintage}. Retrieved ${inventorySource.retrieved_at.slice(0, 10)}.`}
        </SourceNote>
      </section>

      <section>
        <h2>Net generation by year</h2>
        <p className="mt-4 max-w-3xl text-sm">
          {`Million kilowatthours. ${generation.first_year} to ${generation.latest_year}.`}
        </p>
        <div className="mt-4 max-h-[32rem] overflow-auto">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className="sticky top-0 bg-surface text-fg-muted">
              <tr>
                <th className="py-2 pr-3 font-medium">Year</th>
                {generation.sources.map((item) => (
                  <th key={item.id} className="py-2 pr-3 text-right font-medium">{item.name}</th>
                ))}
                <th className="py-2 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody>
              {yearsDesc.map((point) => (
                <tr key={point.date} className="border-t border-border">
                  <td className="py-2 pr-3">{point.date}</td>
                  {generation.sources.map((item) => (
                    <td key={item.id} className="py-2 pr-3 text-right font-mono">{formatExact(at(item.million_kwh, point.date))}</td>
                  ))}
                  <td className="py-2 text-right font-mono">{formatExact(point.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <SourceNote href={generationUrl}>
          {`Source: U.S. Energy Information Administration, Monthly Energy Review Table 7.2a. Data vintage: ${merVintage}. Retrieved ${merRetrieved.slice(0, 10)}.`}
        </SourceNote>
      </section>
    </div>
  );
}

function otherLookup(series: { name: string; points: { date: string; value: string }[] }[]): Record<string, string> {
  const other = series.find((item) => item.name === 'Other technologies');
  return Object.fromEntries((other?.points ?? []).map((point) => [point.date, point.value]));
}

function CapacityTable({
  rows,
  chartTechs,
  otherByYear,
  partial,
}: {
  rows: { year: string; total_mw: string; by_technology: { [key: string]: string | undefined } }[];
  chartTechs: string[];
  otherByYear: Record<string, string>;
  partial: Set<string>;
}) {
  const ordered = [...rows].reverse();
  return (
    <div className="mt-4 max-h-[32rem] overflow-auto">
      <table className="w-full min-w-[860px] text-left text-sm">
        <thead className="sticky top-0 bg-surface text-fg-muted">
          <tr>
            <th className="py-2 pr-3 font-medium">Year</th>
            <th className="py-2 pr-3 text-right font-medium">Total MW</th>
            {chartTechs.map((name) => (
              <th key={name} className="py-2 pr-3 text-right font-medium">{name}</th>
            ))}
            <th className="py-2 text-right font-medium">Other technologies</th>
          </tr>
        </thead>
        <tbody>
          {ordered.map((row) => (
              <tr key={row.year} className="border-t border-border">
                <td className="py-2 pr-3">{partial.has(row.year) ? `${row.year} (partial)` : row.year}</td>
                <td className="py-2 pr-3 text-right font-mono">{formatExact(row.total_mw)}</td>
                {chartTechs.map((name) => (
                  <td key={name} className="py-2 pr-3 text-right font-mono">{formatExact(row.by_technology[name] ?? '0')}</td>
                ))}
                <td className="py-2 text-right font-mono">{formatExact(otherByYear[row.year] ?? '0')}</td>
              </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
