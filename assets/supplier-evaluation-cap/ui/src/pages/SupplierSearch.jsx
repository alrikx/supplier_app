import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Bar, Button, Input, Label, MessageStrip,
  Table, TableHeaderRow, TableHeaderCell,
  TableRow, TableCell, ObjectStatus, Title, FlexBox
} from '@ui5/webcomponents-react'

const SERVICE = '/supplier-evaluation'

function getRatingState(rating) {
  if (rating === 'Recommended')     return 'Positive'
  if (rating === 'Caution')         return 'Critical'
  if (rating === 'Not Recommended') return 'Negative'
  return 'None'
}

export default function SupplierSearch() {
  const navigate = useNavigate()
  const [supplierQuery, setSupplierQuery] = useState('')
  const [materialQuery, setMaterialQuery] = useState('')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [searched, setSearched] = useState(false)

  async function onSearch() {
    setLoading(true)
    setError(null)
    setSearched(true)

    const filters = []
    if (supplierQuery.trim()) {
      filters.push(
        `contains(toupper(SupplierID),toupper('${supplierQuery.trim()}')) or contains(toupper(SupplierName),toupper('${supplierQuery.trim()}'))`
      )
    }
    if (materialQuery.trim()) {
      filters.push(`contains(toupper(MaterialID),toupper('${materialQuery.trim()}'))`)
    }

    const url = filters.length
      ? `${SERVICE}/SupplierScorecards?$filter=${encodeURIComponent(filters.join(' and '))}`
      : `${SERVICE}/SupplierScorecards`

    try {
      const res = await fetch(url, { headers: { Accept: 'application/json' } })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setResults(data.value || [])
    } catch (err) {
      setError(`Failed to load suppliers: ${err.message}`)
      setResults([])
    } finally {
      setLoading(false)
    }
  }

  function onRowClick(row) {
    navigate(`/detail/${row.SupplierID}/${encodeURIComponent(row.MaterialID)}`)
  }

  return (
    <div style={{ padding: '1rem' }}>
      <Bar
        startContent={<Title level="H3">Supplier Evaluation</Title>}
        style={{ marginBottom: '1rem' }}
      />

      {/* Search controls */}
      <FlexBox gap="1rem" style={{ marginBottom: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div>
          <Label for="supplierSearch" showColon>Supplier ID / Name</Label>
          <Input
            id="supplierSearch"
            placeholder="e.g. 1000001 or Alpha"
            value={supplierQuery}
            onInput={(e) => setSupplierQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && onSearch()}
            style={{ minWidth: '220px' }}
          />
        </div>
        <div>
          <Label for="materialInput" showColon>Material Number</Label>
          <Input
            id="materialInput"
            placeholder="e.g. MAT-100"
            value={materialQuery}
            onInput={(e) => setMaterialQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && onSearch()}
            style={{ minWidth: '180px' }}
          />
        </div>
        <Button design="Emphasized" onClick={onSearch} loading={loading}>
          Search
        </Button>
      </FlexBox>

      {error && (
        <MessageStrip design="Negative" hideCloseButton style={{ marginBottom: '1rem' }}>
          {error}
        </MessageStrip>
      )}

      {searched && !loading && results.length === 0 && !error && (
        <MessageStrip design="Information" hideCloseButton>
          No suppliers found. Try a different search term.
        </MessageStrip>
      )}

      {results.length > 0 && (
        <Table
          overflowMode="Scroll"
          headerRow={
            <TableHeaderRow>
              <TableHeaderCell>Supplier ID</TableHeaderCell>
              <TableHeaderCell>Supplier Name</TableHeaderCell>
              <TableHeaderCell>Material</TableHeaderCell>
              <TableHeaderCell>Overall Score</TableHeaderCell>
              <TableHeaderCell>Suitability</TableHeaderCell>
            </TableHeaderRow>
          }
        >
          {results.map((row) => (
            <TableRow
              key={`${row.SupplierID}-${row.MaterialID}`}
              style={{ cursor: 'pointer' }}
              onClick={() => onRowClick(row)}
            >
              <TableCell><Label>{row.SupplierID}</Label></TableCell>
              <TableCell><Label>{row.SupplierName}</Label></TableCell>
              <TableCell><Label>{row.MaterialID}</Label></TableCell>
              <TableCell>
                <Label>{row.OverallScore != null ? `${row.OverallScore}%` : '—'}</Label>
              </TableCell>
              <TableCell>
                <ObjectStatus state={getRatingState(row.SuitabilityRating)} showDefaultIcon>
                  {row.SuitabilityRating || '—'}
                </ObjectStatus>
              </TableCell>
            </TableRow>
          ))}
        </Table>
      )}
    </div>
  )
}
