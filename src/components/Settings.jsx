import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { FACTOR_LABELS } from '../data/sample.js'

const newPlant = { code: '', name: '', state: '', target: '' }

export default function Settings() {
  const { ws, plants, actions } = useOutletContext()
  const [org, setOrg] = useState(() => ({
    name: ws.org.name,
    priceUSD: String(ws.org.priceUSD),
    inrPerUSD: String(ws.org.inrPerUSD),
    factors: Object.fromEntries(Object.keys(FACTOR_LABELS).map((k) => [k, String(ws.org.factors[k] ?? '')])),
  }))
  const [plant, setPlant] = useState(newPlant)
  const [edits, setEdits] = useState({})
  const [error, setError] = useState('')

  const saveOrg = async (e) => {
    e.preventDefault()
    const factors = Object.fromEntries(Object.entries(org.factors).map(([k, v]) => [k, Number(v)]))
    if (Object.values(factors).some((v) => !Number.isFinite(v) || v < 0)) return setError('Emission factors must be numbers of zero or more.')
    setError('')
    await actions.saveOrg({ name: org.name, priceUSD: Number(org.priceUSD), inrPerUSD: Number(org.inrPerUSD), factors })
  }

  const addPlant = async (e) => {
    e.preventDefault()
    if (await actions.addPlant({ ...plant, target: Number(plant.target) })) setPlant(newPlant)
  }

  const savePlant = async (p) => {
    const ed = edits[p.uuid]
    if (await actions.updatePlant(p.uuid, { name: ed.name, state: ed.state, target: Number(ed.target) })) setEdits({ ...edits, [p.uuid]: undefined })
  }

  return (
    <section>
      <h1>Settings</h1>
      <p className="lede">Organization details, emission factors and plant targets. Changes recalculate every screen at once.</p>

      <div className="split">
        <form className="panel form" onSubmit={saveOrg}>
          <h2>Organization and assumptions</h2>
          <label>
            Organization name
            <input id="org-name" required value={org.name} onChange={(e) => setOrg({ ...org, name: e.target.value })} />
          </label>
          <div className="two">
            <label>
              Credit price (US$ per tonne)
              <input id="org-price" type="number" min="0" step="0.5" value={org.priceUSD} onChange={(e) => setOrg({ ...org, priceUSD: e.target.value })} />
            </label>
            <label>
              Exchange rate (₹ per US$)
              <input id="org-fx" type="number" min="0" step="0.5" value={org.inrPerUSD} onChange={(e) => setOrg({ ...org, inrPerUSD: e.target.value })} />
            </label>
          </div>
          <h3>Emission factors (tCO₂ per unit)</h3>
          <p className="note">The defaults are illustrative. Replace them with the values in BEE's published procedures.</p>
          <div className="factors">
            {Object.entries(FACTOR_LABELS).map(([k, label]) => (
              <label key={k}>
                {label}
                <input
                  id={'factor-' + k}
                  type="number"
                  min="0"
                  step="0.001"
                  value={org.factors[k]}
                  onChange={(e) => setOrg({ ...org, factors: { ...org.factors, [k]: e.target.value } })}
                />
              </label>
            ))}
          </div>
          {error && <p className="err">{error}</p>}
          <button className="primary">Save settings</button>
        </form>

        <div className="panel">
          <h2>Plants</h2>
          {plants.length ? (
            <div className="scroll">
              <table className="data">
                <thead>
                  <tr>
                    <th className="name">Code</th>
                    <th>Name</th>
                    <th>State</th>
                    <th className="r">Target</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {plants.map((p) => {
                    const ed = edits[p.uuid]
                    const set = (k) => (e) => setEdits({ ...edits, [p.uuid]: { ...ed, [k]: e.target.value } })
                    return ed ? (
                      <tr key={p.uuid}>
                        <td className="name">{p.id}</td>
                        <td>
                          <input id={'pn-' + p.uuid} aria-label="Name" value={ed.name} onChange={set('name')} />
                        </td>
                        <td>
                          <input id={'ps-' + p.uuid} aria-label="State" value={ed.state} onChange={set('state')} />
                        </td>
                        <td>
                          <input id={'pt-' + p.uuid} aria-label="Target" type="number" step="0.001" min="0" value={ed.target} onChange={set('target')} />
                        </td>
                        <td className="row-tight">
                          <button className="small primary" onClick={() => savePlant(p)}>
                            Save
                          </button>
                          <button className="small" onClick={() => setEdits({ ...edits, [p.uuid]: undefined })}>
                            Cancel
                          </button>
                        </td>
                      </tr>
                    ) : (
                      <tr key={p.uuid}>
                        <td className="name">{p.id}</td>
                        <td>{p.name}</td>
                        <td>{p.state}</td>
                        <td className="r">{p.target}</td>
                        <td>
                          <button className="small" onClick={() => setEdits({ ...edits, [p.uuid]: { name: p.name, state: p.state, target: String(p.target) } })}>
                            Edit
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="note">No plants yet. Add the first one below.</p>
          )}

          <form className="form add-plant" onSubmit={addPlant}>
            <h3>Add a plant</h3>
            <div className="two">
              <label>
                Code
                <input id="np-code" required maxLength={12} placeholder="D" value={plant.code} onChange={(e) => setPlant({ ...plant, code: e.target.value })} />
              </label>
              <label>
                Target (tCO₂e per t cement)
                <input id="np-target" required type="number" step="0.001" min="0.001" value={plant.target} onChange={(e) => setPlant({ ...plant, target: e.target.value })} />
              </label>
            </div>
            <label>
              Name
              <input id="np-name" required value={plant.name} onChange={(e) => setPlant({ ...plant, name: e.target.value })} />
            </label>
            <label>
              State
              <input id="np-state" value={plant.state} onChange={(e) => setPlant({ ...plant, state: e.target.value })} />
            </label>
            <p className="note">The code can't change later, because ledger records refer to it.</p>
            <button className="primary">Add plant</button>
          </form>
        </div>
      </div>
    </section>
  )
}
