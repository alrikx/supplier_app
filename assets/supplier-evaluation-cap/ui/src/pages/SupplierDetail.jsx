import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Bar, Button, Title, ObjectStatus,
  Card, CardHeader, FlexBox,
  Table, TableHeaderRow, TableHeaderCell, TableRow, TableCell,
  Label, Text, Panel, TextArea, BusyIndicator, MessageStrip
} from '@ui5/webcomponents-react'

const SERVICE = '/supplier-evaluation'
// Agent endpoint — configurable via VITE_AGENT_BASE_URL environment variable
const AGENT_BASE_URL = import.meta.env.VITE_AGENT_BASE_URL || '/agent'

function getRatingState(rating) {
  if (rating === 'Recommended')     return 'Positive'
  if (rating === 'Caution')         return 'Critical'
  if (rating === 'Not Recommended') return 'Negative'
  return 'None'
}

function KpiCard({ label, score, threshold }) {
  const num = Number(score)
  const state = score == null ? 'None'
    : num >= threshold ? 'Positive'
    : num >= threshold * 0.8 ? 'Critical'
    : 'Negative'

  return (
    <Card
      header={<CardHeader titleText={label} />}
      style={{ minWidth: '160px', flex: '1 1 160px' }}
    >
      <div style={{ padding: '1rem', textAlign: 'center' }}>
        <ObjectStatus state={state} large>
          {score != null ? `${score}%` : 'No data'}
        </ObjectStatus>
      </div>
    </Card>
  )
}

export default function SupplierDetail() {
  const { supplierID, materialID } = useParams()
  const navigate = useNavigate()

  const [scorecard, setScorecard] = useState(null)
  const [criteria, setCriteria] = useState([])
  const [loadingData, setLoadingData] = useState(true)
  const [dataError, setDataError] = useState(null)

  const [question, setQuestion] = useState('')
  const [agentResponse, setAgentResponse] = useState('')
  const [agentLoading, setAgentLoading] = useState(false)
  const [agentError, setAgentError] = useState(null)

  useEffect(() => {
    async function load() {
      setLoadingData(true)
      setDataError(null)
      try {
        const [scRes, crRes] = await Promise.all([
          fetch(
            `${SERVICE}/SupplierScorecards(SupplierID='${supplierID}',MaterialID='${encodeURIComponent(materialID)}')`,
            { headers: { Accept: 'application/json' } }
          ),
          fetch(
            `${SERVICE}/ScorecardCriteria?$filter=SupplierID eq '${supplierID}' and MaterialID eq '${encodeURIComponent(materialID)}'`,
            { headers: { Accept: 'application/json' } }
          )
        ])

        if (!scRes.ok) throw new Error(`Scorecard fetch failed: HTTP ${scRes.status}`)
        const sc = await scRes.json()
        setScorecard(sc)

        if (crRes.ok) {
          const cr = await crRes.json()
          setCriteria(cr.value || [])
        }
      } catch (err) {
        setDataError(err.message)
      } finally {
        setLoadingData(false)
      }
    }
    load()
  }, [supplierID, materialID])

  async function onAskAgent() {
    if (!question.trim()) return
    setAgentLoading(true)
    setAgentError(null)
    setAgentResponse('')

    const context = scorecard
      ? `Supplier: ${scorecard.SupplierName} (${supplierID}), Material: ${materialID}, ` +
        `Delivery: ${scorecard.DeliveryScore}%, Quality: ${scorecard.QualityScore}%, ` +
        `Price: ${scorecard.PriceScore}%, Overall: ${scorecard.OverallScore}%, ` +
        `Rating: ${scorecard.SuitabilityRating}`
      : `Supplier: ${supplierID}, Material: ${materialID}`

    try {
      const res = await fetch(`${AGENT_BASE_URL}/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: `${question}\n\nContext: ${context}`,
          context_id: `${supplierID}-${materialID}`
        })
      })

      if (!res.ok) throw new Error(`Agent returned HTTP ${res.status}`)
      const data = await res.json()
      // Support both streaming text and A2A response structures
      const text = data?.result?.text || data?.text || data?.message || JSON.stringify(data)
      setAgentResponse(text)
    } catch (err) {
      setAgentError(`Could not reach the AI assistant: ${err.message}`)
    } finally {
      setAgentLoading(false)
    }
  }

  if (loadingData) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}>
        <BusyIndicator active size="Large" />
      </div>
    )
  }

  if (dataError) {
    return (
      <div style={{ padding: '1rem' }}>
        <Bar startContent={<Title level="H3">Supplier Detail</Title>} />
        <MessageStrip design="Negative" hideCloseButton style={{ marginTop: '1rem' }}>
          {dataError}
        </MessageStrip>
        <Button onClick={() => navigate('/')} style={{ marginTop: '1rem' }}>Back to Search</Button>
      </div>
    )
  }

  return (
    <div style={{ padding: '1rem' }}>
      <Bar
        startContent={<Title level="H3">{scorecard?.SupplierName || supplierID}</Title>}
        endContent={
          <Button design="Transparent" onClick={() => navigate('/')}>← Back</Button>
        }
        style={{ marginBottom: '1rem' }}
      />

      {/* Header info */}
      <FlexBox gap="1.5rem" style={{ marginBottom: '1.5rem', flexWrap: 'wrap' }}>
        <div><Label showColon>Supplier ID</Label> <Text>{supplierID}</Text></div>
        <div><Label showColon>Material</Label> <Text>{materialID}</Text></div>
        <div>
          <Label showColon>Last Updated</Label>{' '}
          <Text>{scorecard?.LastUpdated ? new Date(scorecard.LastUpdated).toLocaleDateString() : '—'}</Text>
        </div>
      </FlexBox>

      {/* Suitability indicator */}
      <Card
        header={<CardHeader titleText="Suitability Indication" />}
        style={{ marginBottom: '1.5rem' }}
      >
        <div style={{ padding: '1rem' }}>
          <ObjectStatus
            state={getRatingState(scorecard?.SuitabilityRating)}
            large
            showDefaultIcon
            style={{ fontSize: '1.2rem', marginBottom: '0.5rem' }}
          >
            {scorecard?.SuitabilityRating || 'Unknown'}
          </ObjectStatus>
          {scorecard?.SuitabilityReason && (
            <Text style={{ display: 'block', color: 'var(--sapContent_LabelColor)', marginTop: '0.5rem' }}>
              {scorecard.SuitabilityReason}
            </Text>
          )}
        </div>
      </Card>

      {/* KPI tiles */}
      <FlexBox gap="1rem" style={{ marginBottom: '1.5rem', flexWrap: 'wrap' }}>
        <KpiCard label="Delivery Score" score={scorecard?.DeliveryScore} threshold={75} />
        <KpiCard label="Quality Score"  score={scorecard?.QualityScore}  threshold={70} />
        <KpiCard label="Price Score"    score={scorecard?.PriceScore}    threshold={60} />
        <KpiCard label="Overall Score"  score={scorecard?.OverallScore}  threshold={75} />
      </FlexBox>

      {/* Criteria breakdown */}
      {criteria.length > 0 && (
        <Card
          header={<CardHeader titleText="Criteria Breakdown" />}
          style={{ marginBottom: '1.5rem' }}
        >
          <Table
            overflowMode="Scroll"
            headerRow={
              <TableHeaderRow>
                <TableHeaderCell>Criterion</TableHeaderCell>
                <TableHeaderCell>Score</TableHeaderCell>
                <TableHeaderCell>Weight</TableHeaderCell>
              </TableHeaderRow>
            }
          >
            {criteria.map((c) => (
              <TableRow key={c.ID}>
                <TableCell><Label>{c.CriterionName}</Label></TableCell>
                <TableCell><Label>{c.CriterionScore != null ? `${c.CriterionScore}%` : '—'}</Label></TableCell>
                <TableCell><Label>{c.WeightPercent != null ? `${c.WeightPercent}%` : '—'}</Label></TableCell>
              </TableRow>
            ))}
          </Table>
        </Card>
      )}

      {/* AI Assistant */}
      <Panel
        headerText="AI Assistant"
        collapsed
        style={{ marginBottom: '1.5rem' }}
      >
        <div style={{ padding: '1rem' }}>
          <Label style={{ display: 'block', marginBottom: '0.5rem' }}>
            Ask a question about this supplier:
          </Label>
          <TextArea
            rows={3}
            placeholder="Ask about this supplier…"
            value={question}
            onInput={(e) => setQuestion(e.target.value)}
            style={{ width: '100%', marginBottom: '0.75rem' }}
          />
          <Button
            design="Emphasized"
            onClick={onAskAgent}
            loading={agentLoading}
            disabled={!question.trim()}
          >
            Ask
          </Button>

          {agentError && (
            <MessageStrip design="Negative" hideCloseButton style={{ marginTop: '1rem' }}>
              {agentError}
            </MessageStrip>
          )}

          {agentLoading && (
            <div style={{ marginTop: '1rem' }}>
              <BusyIndicator active />
            </div>
          )}

          {agentResponse && !agentLoading && (
            <div
              style={{
                marginTop: '1rem',
                padding: '1rem',
                background: 'var(--sapGroup_ContentBackground)',
                borderRadius: '0.5rem',
                whiteSpace: 'pre-wrap',
                lineHeight: '1.6'
              }}
            >
              <Label style={{ display: 'block', fontWeight: 'bold', marginBottom: '0.5rem' }}>
                AI Response:
              </Label>
              <Text>{agentResponse}</Text>
            </div>
          )}
        </div>
      </Panel>
    </div>
  )
}
