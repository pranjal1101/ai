import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCurrencyInr, getIntentTone } from '../../utils/crmHelpers';
import StatusBadge from '../common/StatusBadge';

export default function DashboardCharts({
  charts,
  scope,
  canLinkCompanies = false,
  canLinkCampaigns = false,
}) {
  const INDUSTRY_COLORS = ['#1e40af', '#059669', '#d97706', '#7c3aed', '#0891b2', '#dc2626', '#0f766e', '#ea580c', '#4f46e5', '#0d9488'];

  const {
    leadsByStatus = [],
    companiesByIndustry = [],
    monthlyLeadGeneration = [],
    campaignPerformance = [],
    highIntentCompanies = [],
    salesRepPerformance = [],
  } = charts || {};

  return (
    <div className="mp-chart-grid">
      <section className="mp-card mp-chart-card">
        <div className="mp-section-header">
          <h2 className="mp-section-title">Leads by Status</h2>
        </div>
        {!scope?.canViewLeads ? (
          <p className="mp-empty-state">
            Lead status distribution is outside your role permissions.
          </p>
        ) : leadsByStatus.length === 0 ? (
          <p className="mp-empty-state">No leads recorded in your scope yet.</p>
        ) : (
          <div className="mp-chart-container">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={leadsByStatus}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="status" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar
                  dataKey="count"
                  name="Leads"
                  fill="#1e40af"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <section className="mp-card mp-chart-card">
        <div className="mp-section-header">
          <h2 className="mp-section-title">Companies by Industry</h2>
        </div>
        {companiesByIndustry.length === 0 ? (
          <p className="mp-empty-state">
            No companies available in your scope yet.
          </p>
        ) : (
          <div className="mp-chart-container" style={{ height: 360 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart margin={{ top: 12, right: 24, bottom: 64, left: 24 }}>
                <Pie
                  data={companiesByIndustry}
                  dataKey="count"
                  nameKey="industry"
                  cx="50%"
                  cy="43%"
                  outerRadius={88}
                  minAngle={2}
                  labelLine={{ stroke: '#64748b', strokeWidth: 1, length: 34, length2: 28 }}
                  label={({ x, y, cx, value }) => {
                    const side = x >= cx ? 1 : -1;
                    return (
                      <text
                        x={x + side * 12}
                        y={y}
                        fill="#475569"
                        textAnchor={side > 0 ? 'start' : 'end'}
                        dominantBaseline="central"
                        fontSize={13}
                        fontWeight={600}
                      >
                        {value}
                      </text>
                    );
                  }}
                >
                  {companiesByIndustry.map((entry, idx) => (
                    <Cell
                      key={entry.industry}
                      fill={INDUSTRY_COLORS[idx % INDUSTRY_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => [value, 'Companies']} />
                <Legend
                  verticalAlign="bottom"
                  align="center"
                  wrapperStyle={{ fontSize: 12, paddingTop: 12 }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <section className="mp-card mp-chart-card">
        <div className="mp-section-header">
          <h2 className="mp-section-title">Monthly Lead Generation</h2>
        </div>
        {!scope?.canViewLeads ? (
          <p className="mp-empty-state">
            Lead generation history is outside your role permissions.
          </p>
        ) : monthlyLeadGeneration.length === 0 ? (
          <p className="mp-empty-state">No monthly lead history yet.</p>
        ) : (
          <div className="mp-chart-container">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyLeadGeneration}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="count"
                  name="Leads Created"
                  stroke="#059669"
                  fill="#a7f3d0"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <section className="mp-card mp-chart-card">
        <div className="mp-section-header">
          <h2 className="mp-section-title">Campaign Performance</h2>
        </div>
        {!scope?.canViewCampaigns ? (
          <p className="mp-empty-state">
            Campaign analytics are restricted to Admin and Marketing Manager roles.
          </p>
        ) : campaignPerformance.length === 0 ? (
          <p className="mp-empty-state">No campaigns created yet.</p>
        ) : (
          <div className="mp-chart-container">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={campaignPerformance}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar
                  dataKey="totalTargetedCompanies"
                  name="Targeted Cos"
                  fill="#1e40af"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="enquiriesCount"
                  name="Enquiries"
                  fill="#d97706"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="convertedLeadsCount"
                  name="Converted Leads"
                  fill="#059669"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <section className="mp-card mp-chart-card">
        <div className="mp-section-header">
          <h2 className="mp-section-title">High-Intent Companies</h2>
        </div>
        {highIntentCompanies.length === 0 ? (
          <p className="mp-empty-state">
            No High Intent companies (&ge; 70 score) in your scope right now.
          </p>
        ) : (
          <div className="mp-table-wrap">
            <table className="mp-table">
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Industry</th>
                  <th>Score</th>
                </tr>
              </thead>
              <tbody>
                {highIntentCompanies.map((company) => {
                  const score = company.intentScore ?? 0;
                  const tone = getIntentTone(company.intentClassification);
                  return (
                    <tr key={company._id}>
                      <td>
                        {canLinkCompanies ? (
                          <Link
                            to={`/companies/${company._id}`}
                            className="mp-link"
                          >
                            {company.name}
                          </Link>
                        ) : (
                          company.name
                        )}
                      </td>
                      <td>{company.industry || '—'}</td>
                      <td>
                        <div className="mp-intent-cell">
                          <div className="mp-intent-row">
                            <span className="mp-intent-score">{score}</span>
                            <StatusBadge status={company.intentClassification} />
                          </div>
                          <div className="mp-intent-meter">
                            <div
                              className={`mp-intent-meter-fill mp-intent-meter-fill--${tone}`}
                              style={{ width: `${score}%` }}
                            />
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mp-card mp-chart-card">
        <div className="mp-section-header">
          <h2 className="mp-section-title">Sales Representative Performance</h2>
        </div>
        {!scope?.canViewSalesRepPerf ? (
          <p className="mp-empty-state">
            Sales representative metrics are outside your current data scope.
          </p>
        ) : salesRepPerformance.length === 0 ? (
          <p className="mp-empty-state">
            No assigned lead performance metrics available yet.
          </p>
        ) : (
          <div className="mp-table-wrap">
            <table className="mp-table">
              <thead>
                <tr>
                  <th>Representative</th>
                  <th>Assigned</th>
                  <th>Converted</th>
                  <th>Conv. Rate</th>
                  <th>Open Pipeline</th>
                </tr>
              </thead>
              <tbody>
                {salesRepPerformance.map((rep) => (
                  <tr key={rep.repId}>
                    <td>{rep.name}</td>
                    <td>{rep.totalAssignedLeads}</td>
                    <td>{rep.convertedLeads}</td>
                    <td>{rep.conversionRate}%</td>
                    <td>{formatCurrencyInr(rep.openPipelineValue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {scope?.canViewCampaigns && campaignPerformance.length > 0 && (
        <section
          className="mp-card mp-chart-card"
          style={{ gridColumn: '1 / -1' }}
        >
          <div className="mp-section-header">
            <h2 className="mp-section-title">Campaign Conversion Summary</h2>
          </div>
          <div className="mp-table-wrap">
            <table className="mp-table">
              <thead>
                <tr>
                  <th>Campaign</th>
                  <th>Status</th>
                  <th>Targeted Companies</th>
                  <th>Contacts</th>
                  <th>Enquiries</th>
                  <th>Converted Leads</th>
                  <th>Conversion Rate</th>
                  <th>Open Pipeline</th>
                </tr>
              </thead>
              <tbody>
                {campaignPerformance.map((item) => (
                  <tr key={item.campaignId}>
                    <td>
                      {canLinkCampaigns ? (
                        <Link
                          to={`/campaigns/${item.campaignId}`}
                          className="mp-link"
                        >
                          {item.name}
                        </Link>
                      ) : (
                        item.name
                      )}
                    </td>
                    <td>
                      <StatusBadge status={item.status} />
                    </td>
                    <td>{item.totalTargetedCompanies}</td>
                    <td>{item.totalContactsTargeted}</td>
                    <td>{item.enquiriesCount}</td>
                    <td>{item.convertedLeadsCount}</td>
                    <td>{item.conversionRate}%</td>
                    <td>{formatCurrencyInr(item.openRevenuePipeline)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
