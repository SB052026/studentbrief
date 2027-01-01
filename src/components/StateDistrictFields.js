'use client'

import indiaLocations from '@/data/india-states-districts.json'

const states = indiaLocations.states

export default function StateDistrictFields({
  state,
  district,
  otherDistrict,
  onStateChange,
  onDistrictChange,
  onOtherDistrictChange,
  inputStyle,
  labelStyle,
}) {
  const selectedState = states.find((item) => item.name === state)
  const districts = selectedState?.districts || []
  const fieldStyle = inputStyle || {
    width: '100%', minHeight: 46, padding: '10px 12px',
    border: '1px solid #cbd5e1', borderRadius: 8,
    background: '#fff', color: '#172f68', boxSizing: 'border-box',
  }
  const fieldLabelStyle = labelStyle || {
    display: 'grid', gap: 6, color: '#1e293b', fontSize: 13, fontWeight: 700,
  }

  return (
    <>
      <label style={fieldLabelStyle}>
        State / Union Territory *
        <select required autoComplete="address-level1" value={state} onChange={(event) => onStateChange(event.target.value)} style={fieldStyle}>
          <option value="">Select State / UT</option>
          {states.map((item) => <option key={item.code} value={item.name}>{item.name}</option>)}
        </select>
      </label>
      <label style={fieldLabelStyle}>
        District *
        <select required autoComplete="address-level2" value={district} disabled={!selectedState} onChange={(event) => onDistrictChange(event.target.value)} style={fieldStyle}>
          <option value="">Select District</option>
          {districts.map((name) => <option key={name} value={name}>{name}</option>)}
        </select>
      </label>
      {district === 'Other' && (
        <label style={fieldLabelStyle}>
          Enter District Name *
          <input required maxLength={100} value={otherDistrict} onChange={(event) => onOtherDistrictChange(event.target.value)} placeholder="Enter your district name" style={fieldStyle} />
        </label>
      )}
    </>
  )
}
