import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FormField } from '../../components/FormField/FormField';
import { TextArea } from '../../components/TextArea/TextArea';
import { TextInput } from '../../components/TextInput/TextInput';
import { DOC_TYPES } from '../lib/constants';
import { formatDate, formatMoney } from '../lib/format';
import { calcReferralPoints, describeRule } from '../lib/referralPoints';
import { isGiftOverdue, releaseFor } from '../lib/selectors';
import { defaultTipIcon, TIP_SECTION_ICONS } from '../lib/tipIcons';
import { usePortal } from '../store/portalStore';
import { tripTabPath } from '../lib/tripTabs';
import { Banner, ConfirmDialog, DataTable, IconButton, KpiCard, Modal, PageHeader, SectionCard, StatusPill } from '../components/ui';

function family(state, id) {
  return state.customers.find((item) => item.id === id)?.familyName || '—';
}

export function VisualizationPage() {
  const { state } = usePortal();
  const confirmed = state.bookings.filter((booking) => booking.reference);
  const notShared = confirmed.filter((booking) => booking.visualization?.status !== 'Shared' && !booking.tripCompletedAt);
  const shared = confirmed.filter((booking) => booking.visualization?.status === 'Shared');
  const rows = confirmed.map((booking) => ({
    id: booking.id,
    search: `${booking.reference || ''} ${family(state, booking.customerId)} ${booking.destination} ${booking.visualization?.fileName || ''} ${booking.visualization?.status || 'Not Shared'}`,
    sort: { travel: booking.startDate, shared: booking.visualization?.sharedAt || '' },
    booking,
  }));
  return (
    <div className="stack">
      <PageHeader title="Itinerary visualization" lede="The video is shared before the second 25% can be requested. The two statuses stay separate." />
      <div className="kpi-grid">
        <KpiCard label="Not shared" value={notShared.length} />
        <KpiCard label="Shared" value={shared.length} />
      </div>
      <DataTable
        rows={rows}
        searchPlaceholder="Search visualizations"
        columns={[
          { key: 'ref', label: 'Reference', render: (row) => <Link to={tripTabPath(row.booking.enquiryId, 'Visualization')}>{row.booking.reference}</Link> },
          { key: 'family', label: 'Customer', render: (row) => family(state, row.booking.customerId) },
          { key: 'dest', label: 'Destination', render: (row) => row.booking.destination },
          { key: 'file', label: 'File', render: (row) => row.booking.visualization?.fileName || '—' },
          { key: 'travel', label: 'Travel', sort: true, render: (row) => `${formatDate(row.booking.startDate)} – ${formatDate(row.booking.endDate)}` },
          { key: 'shared', label: 'Shared', sort: true, render: (row) => formatDate(row.booking.visualization?.sharedAt) },
          { key: 'status', label: 'Status', render: (row) => <StatusPill value={row.booking.visualization?.status || 'Not Shared'} /> },
        ]}
      />
    </div>
  );
}

function blankTipsTemplate() {
  return {
    name: '',
    country: '',
    status: 'Active',
    closing: 'Have a Wonderful Journey!',
    sections: [],
  };
}

function blankSectionDraft() {
  return { heading: '', icon: '✦', items: [''] };
}

function cloneTipsTemplate(item) {
  return {
    ...item,
    sections: (item.sections || []).map((section) => ({
      heading: section.heading || '',
      icon: section.icon || defaultTipIcon(section.heading),
      items: [...(section.items || [])],
    })),
  };
}

function TipIconPicker({ id, value, onChange }) {
  const selected = value || '✦';
  return (
    <FormField id={id} label="Section icon (PDF)">
      <div className="tip-icon-picker" role="listbox" aria-label="Section icon">
        {TIP_SECTION_ICONS.map((option) => (
          <button
            key={option.emoji}
            type="button"
            role="option"
            aria-selected={selected === option.emoji}
            title={option.label}
            className={`tip-icon-option${selected === option.emoji ? ' is-selected' : ''}`}
            onClick={() => onChange(option.emoji)}
          >
            <span aria-hidden="true">{option.emoji}</span>
          </button>
        ))}
      </div>
    </FormField>
  );
}

function normaliseDraftSection(draft) {
  const heading = String(draft.heading || '').trim();
  const icon = String(draft.icon || '').trim() || defaultTipIcon(heading);
  const items = (Array.isArray(draft.items) ? draft.items : String(draft.items || '').split('\n'))
    .map((item) => String(item || '').trim())
    .filter(Boolean);
  return { heading, icon, items };
}

export function TravelTipsPage() {
  const { state, updateTemplateStatus, saveTipsTemplate, deleteTipsTemplate } = usePortal();
  const [notice, setNotice] = useState('');
  const [sectionNotice, setSectionNotice] = useState('');
  const [preview, setPreview] = useState(null);
  const [editing, setEditing] = useState(null);
  const [sectionDraft, setSectionDraft] = useState(blankSectionDraft());
  const [sectionEditIndex, setSectionEditIndex] = useState(null);
  const [removeId, setRemoveId] = useState(null);

  const openEditor = (template) => {
    setEditing(template);
    setSectionDraft(blankSectionDraft());
    setSectionEditIndex(null);
    setSectionNotice('');
  };

  const closeEditor = () => {
    setEditing(null);
    setSectionDraft(blankSectionDraft());
    setSectionEditIndex(null);
    setSectionNotice('');
  };

  const saveSectionDraft = () => {
    const next = normaliseDraftSection(sectionDraft);
    if (!next.heading) return setSectionNotice('Section heading is required.');
    if (!next.items.length) return setSectionNotice('Add at least one tip line.');
    setEditing((current) => {
      const sections = [...(current.sections || [])];
      if (sectionEditIndex === null) sections.push(next);
      else sections[sectionEditIndex] = next;
      return { ...current, sections };
    });
    setSectionDraft(blankSectionDraft());
    setSectionEditIndex(null);
    setSectionNotice(sectionEditIndex === null ? 'Section saved. Add the next one below.' : 'Section updated.');
  };

  const editSavedSection = (index) => {
    const section = editing.sections[index];
    setSectionDraft({
      heading: section.heading || '',
      icon: section.icon || defaultTipIcon(section.heading),
      items: [...(section.items || [])],
    });
    setSectionEditIndex(index);
    setSectionNotice('Editing section. Click Save Section when done.');
  };

  const moveSavedSection = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= editing.sections.length) return;
    setEditing((current) => {
      const sections = [...current.sections];
      const [row] = sections.splice(index, 1);
      sections.splice(target, 0, row);
      return { ...current, sections };
    });
    if (sectionEditIndex === index) setSectionEditIndex(target);
    else if (sectionEditIndex === target) setSectionEditIndex(index);
  };

  const removeSavedSection = (index) => {
    setEditing((current) => ({
      ...current,
      sections: current.sections.filter((_, i) => i !== index),
    }));
    if (sectionEditIndex === index) {
      setSectionDraft(blankSectionDraft());
      setSectionEditIndex(null);
    } else if (sectionEditIndex !== null && sectionEditIndex > index) {
      setSectionEditIndex(sectionEditIndex - 1);
    }
  };

  const saveEditor = () => {
    const result = saveTipsTemplate({
      ...editing,
      sections: editing.sections.map((section) => ({
        heading: section.heading,
        icon: section.icon || defaultTipIcon(section.heading),
        items: Array.isArray(section.items) ? section.items : String(section.items || '').split('\n'),
      })),
    });
    setNotice(result.error || (editing.id ? 'Template updated.' : 'Template added.'));
    if (result.ok) closeEditor();
  };

  return (
    <div className="stack">
      <PageHeader
        title="Travel tips templates"
        lede="Create destination packs here. Active templates appear in the booking Tips tab."
        actions={<button type="button" className="btn" onClick={() => openEditor(blankTipsTemplate())}>Add template</button>}
      />
      <Banner>{notice}</Banner>
      <DataTable
        rows={state.travelTipsTemplates.map((item) => ({ id: item.id, search: `${item.name} ${item.country} ${item.status}`, sort: { name: item.name }, item }))}
        columns={[
          { key: 'name', label: 'Template', sort: true, render: (row) => row.item.name },
          { key: 'country', label: 'Destination', render: (row) => row.item.country },
          { key: 'sections', label: 'Sections', render: (row) => row.item.sections?.length || 0 },
          { key: 'status', label: 'Status', render: (row) => <StatusPill value={row.item.status} /> },
          { key: 'updated', label: 'Last updated', render: (row) => formatDate(row.item.updatedAt) },
          { key: 'actions', label: '', render: (row) => (
            <span className="inline-actions">
              <IconButton icon="eye" label="Preview" onClick={() => setPreview(row.item)} />
              <IconButton icon="edit" label="Edit" onClick={() => openEditor(cloneTipsTemplate(row.item))} />
              <IconButton
                icon={row.item.status === 'Active' ? 'pause' : 'play'}
                label={row.item.status === 'Active' ? 'Make inactive' : 'Make active'}
                onClick={() => updateTemplateStatus({ id: row.item.id, status: row.item.status === 'Active' ? 'Inactive' : 'Active' })}
              />
              <IconButton icon="trash" label="Delete" onClick={() => setRemoveId(row.item.id)} />
            </span>
          ) },
        ]}
      />
      <Modal open={Boolean(preview)} wide title={preview?.name || ''} onClose={() => setPreview(null)}>
        {preview?.sections.map((section) => (
          <section key={section.heading}>
            <h3>{section.icon || defaultTipIcon(section.heading)} {section.heading}</h3>
            <ul>{section.items.map((item) => <li key={item}>{item}</li>)}</ul>
          </section>
        ))}
        <p>{preview?.closing}</p>
      </Modal>
      <Modal open={Boolean(editing)} wide title={editing?.id ? 'Edit travel tips template' : 'Add travel tips template'} onClose={closeEditor}>
        {editing ? (
          <div className="stack">
            <FormField id="tt-name" label="Template name" required>
              <TextInput id="tt-name" value={editing.name} onChange={(event) => setEditing({ ...editing, name: event.target.value })} />
            </FormField>
            <FormField id="tt-country" label="Destination / country" required>
              <TextInput id="tt-country" value={editing.country} onChange={(event) => setEditing({ ...editing, country: event.target.value })} />
            </FormField>
            <FormField id="tt-status" label="Status">
              <select id="tt-status" className="select-control" value={editing.status} onChange={(event) => setEditing({ ...editing, status: event.target.value })}>
                <option>Active</option>
                <option>Inactive</option>
              </select>
            </FormField>
            <FormField id="tt-closing" label="Closing line">
              <TextInput id="tt-closing" value={editing.closing || ''} onChange={(event) => setEditing({ ...editing, closing: event.target.value })} />
            </FormField>

            <SectionCard title="Saved sections">
              {editing.sections.length ? (
                <div className="table-scroll">
                  <table className="grid">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Icon</th>
                        <th>Heading</th>
                        <th>Tips</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {editing.sections.map((section, index) => (
                        <tr key={`saved-sec-${index}`}>
                          <td>{index + 1}</td>
                          <td><span className="tips-emoji" aria-hidden="true">{section.icon || defaultTipIcon(section.heading)}</span></td>
                          <td>{section.heading}</td>
                          <td>{section.items?.length || 0}</td>
                          <td>
                            <span className="inline-actions">
                              <IconButton icon="edit" label="Edit" onClick={() => editSavedSection(index)} />
                              <IconButton icon="up" label="Move up" disabled={index === 0} onClick={() => moveSavedSection(index, -1)} />
                              <IconButton icon="down" label="Move down" disabled={index === editing.sections.length - 1} onClick={() => moveSavedSection(index, 1)} />
                              <IconButton icon="trash" label="Remove" onClick={() => removeSavedSection(index)} />
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="muted">No sections yet. Fill the form below and click Save Section.</p>
              )}
            </SectionCard>

            <SectionCard title={sectionEditIndex === null ? 'Section details' : `Edit section ${sectionEditIndex + 1}`}>
              <Banner>{sectionNotice}</Banner>
              <FormField id="tt-h" label="Section heading" required>
                <TextInput id="tt-h" value={sectionDraft.heading} onChange={(event) => setSectionDraft({ ...sectionDraft, heading: event.target.value })} />
              </FormField>
              <TipIconPicker
                id="tt-icon"
                value={sectionDraft.icon || defaultTipIcon(sectionDraft.heading)}
                onChange={(icon) => setSectionDraft({ ...sectionDraft, icon })}
              />
              <FormField id="tt-i" label="Tip lines (one per line)" required>
                <TextArea
                  id="tt-i"
                  rows={4}
                  value={Array.isArray(sectionDraft.items) ? sectionDraft.items.join('\n') : sectionDraft.items}
                  onChange={(event) => setSectionDraft({ ...sectionDraft, items: event.target.value.split('\n') })}
                />
              </FormField>
              <div className="inline-actions">
                {sectionEditIndex !== null ? (
                  <button type="button" className="btn btn-ghost" onClick={() => { setSectionDraft(blankSectionDraft()); setSectionEditIndex(null); setSectionNotice(''); }}>Cancel edit</button>
                ) : null}
                <button type="button" className="btn" onClick={saveSectionDraft}>Save Section</button>
              </div>
            </SectionCard>

            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={closeEditor}>Cancel</button>
              <button type="button" className="btn" onClick={saveEditor}>Save template</button>
            </div>
          </div>
        ) : null}
      </Modal>
      <ConfirmDialog
        open={Boolean(removeId)}
        title="Delete template"
        danger
        confirmLabel="Delete"
        message="Delete this travel tips template? Booking packs already generated keep their copy."
        onClose={() => setRemoveId(null)}
        onConfirm={() => {
          const result = deleteTipsTemplate({ id: removeId });
          setNotice(result.error || 'Template deleted.');
          setRemoveId(null);
        }}
      />
    </div>
  );
}

export function TripFilesPage() {
  const { state } = usePortal();
  const [type, setType] = useState('All');
  const rows = state.documents
    .filter((doc) => doc.status !== 'Replaced' && (type === 'All' || doc.type === type))
    .map((doc) => {
      const booking = state.bookings.find((item) => item.id === doc.bookingId);
      return {
        id: doc.id,
        search: `${doc.name} ${doc.description || ''} ${doc.fileName || ''} ${booking?.reference || ''} ${doc.type}`,
        sort: { uploaded: doc.uploadedAt, travel: doc.travelDate },
        doc,
        booking,
      };
    });
  return (
    <div className="stack">
      <PageHeader title="Trip files" lede="Central index of supporting documents across bookings. Open a booking’s Files tab to upload, then share that booking’s customer repo link." />
      <div className="filters">
        {['All', ...DOC_TYPES].map((item) => <button key={item} type="button" className={`tab ${type === item ? 'active' : ''}`} onClick={() => setType(item)}>{item}</button>)}
      </div>
      <DataTable
        rows={rows}
        columns={[
          { key: 'name', label: 'Title', render: (row) => (
            <span>
              <strong>{row.doc.name}</strong>
              {row.doc.description ? <><br /><span className="muted">{row.doc.description}</span></> : null}
            </span>
          ) },
          { key: 'file', label: 'File', render: (row) => row.doc.fileName || '—' },
          { key: 'type', label: 'Type', render: (row) => row.doc.type },
          { key: 'booking', label: 'Booking', render: (row) => <Link to={`/admin/trips/${row.booking?.enquiryId}`}>{row.booking?.reference || row.booking?.id}</Link> },
          { key: 'travel', label: 'Travel date', sort: true, render: (row) => formatDate(row.doc.travelDate) },
          { key: 'who', label: 'Traveller', render: (row) => row.doc.travellerIds?.includes('all') ? 'All travellers' : 'Selected' },
          { key: 'uploaded', label: 'Uploaded', sort: true, render: (row) => formatDate(row.doc.uploadedAt) },
          { key: 'status', label: 'Status', render: (row) => <StatusPill value={row.doc.status} /> },
        ]}
      />
    </div>
  );
}

export function WalletsPage() {
  const { state } = usePortal();
  const rows = state.bookings.filter((booking) => booking.reference).map((booking) => {
    const release = releaseFor(state, booking);
    return {
      id: booking.id,
      search: `${booking.reference || ''} ${family(state, booking.customerId)} ${booking.destination} ${release.status}`,
      sort: { travel: booking.startDate, status: release.status },
      booking,
      release,
    };
  });
  return (
    <div className="stack">
      <PageHeader title="Travel Wallet" lede="Release is one action for the tickets and the wallet. Payment and unfinished active tasks block it." />
      <div className="kpi-grid">
        <KpiCard label="Confirmed bookings" value={rows.length} />
        <KpiCard label="On hold" value={rows.filter((row) => row.release.status.startsWith('On Hold')).length} />
        <KpiCard label="Ready" value={rows.filter((row) => row.release.status === 'Ready for Release').length} />
        <KpiCard label="Released" value={rows.filter((row) => row.release.status === 'Released').length} />
      </div>
      <DataTable
        rows={rows}
        searchPlaceholder="Search wallets"
        pageSize={10}
        columns={[
          { key: 'ref', label: 'Reference', render: (row) => <Link to={tripTabPath(row.booking.enquiryId, 'Wallet')}>{row.booking.reference}</Link> },
          { key: 'family', label: 'Customer', render: (row) => family(state, row.booking.customerId) },
          { key: 'dest', label: 'Destination', render: (row) => row.booking.destination },
          { key: 'travel', label: 'Travel', sort: true, render: (row) => `${formatDate(row.booking.startDate)} – ${formatDate(row.booking.endDate)}` },
          { key: 'status', label: 'Status', sort: true, render: (row) => <StatusPill value={row.release.status} /> },
          { key: 'missing', label: 'Missing', render: (row) => (row.release.missing.length ? row.release.missing.length : '—') },
          { key: 'view', label: 'Customer view', render: (row) => (row.release.status === 'Released' ? <Link to={`/wallet/${row.booking.id}`}>Open</Link> : '—') },
        ]}
      />
    </div>
  );
}

export function GiftsPage() {
  const { state } = usePortal();
  const rows = state.gifts.map((gift) => {
    const booking = state.bookings.find((item) => item.id === gift.bookingId);
    const customer = family(state, booking?.customerId);
    return {
      id: gift.id,
      search: `${booking?.reference || ''} ${customer} ${gift.stage} ${gift.dueDate || ''}`,
      sort: { due: gift.dueDate || '', stage: gift.stage || '' },
      gift,
      booking,
      customer,
      overdue: isGiftOverdue(gift),
    };
  });
  return (
    <div className="stack">
      <PageHeader title="Trip closure and gifts" lede="A gift task exists only after the trip is marked completed." />
      <div className="kpi-grid">
        <KpiCard label="Overdue" value={rows.filter((row) => row.overdue).length} tone="bad" />
        <KpiCard label="In progress" value={rows.filter((row) => !['Completed', 'Delivered', 'Not Started'].includes(row.gift.stage)).length} />
        <KpiCard label="Delivered or closed" value={rows.filter((row) => row.gift.stage === 'Delivered' || row.gift.stage === 'Completed').length} />
      </div>
      <DataTable
        rows={rows}
        searchPlaceholder="Search gifts"
        pageSize={10}
        initialSort={{ key: 'due', dir: 1 }}
        columns={[
          { key: 'ref', label: 'Reference', render: (row) => (row.booking?.enquiryId ? <Link to={tripTabPath(row.booking.enquiryId, 'Gift')}>{row.booking.reference || '—'}</Link> : '—') },
          { key: 'family', label: 'Customer', render: (row) => row.customer },
          { key: 'due', label: 'Due', sort: true, render: (row) => (row.overdue ? <span className="pill pill-warn">{formatDate(row.gift.dueDate)}</span> : formatDate(row.gift.dueDate)) },
          { key: 'stage', label: 'Stage', sort: true, render: (row) => <StatusPill value={row.gift.stage} /> },
        ]}
      />
    </div>
  );
}

export function ConfigurationPage() {
  const portal = usePortal();
  const { state, saveConfig, savePointRule, deletePointRule, resetDemo } = portal;
  const [notice, setNotice] = useState('');
  const [rule, setRule] = useState(null);
  const [removeId, setRemoveId] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [config, setConfig] = useState(state.config);
  return (
    <div className="stack">
      <PageHeader title="Configuration" lede="The 50 / 25 / 25 split is fixed. Referral points and the gift due date are the settings you can change." />
      <Banner>{notice}</Banner>
      <SectionCard title="Payment structure">
        <p>Initial payment 50% after the lock pack is shared.</p>
        <p>Second payment 25% after the itinerary visualization is shared.</p>
        <p>Final payment 25% before tickets and the Travel Wallet are released.</p>
      </SectionCard>
      <SectionCard title="Gift due date and terms">
        <FormField id="days" label="Days after the trip end (15–20)"><TextInput id="days" value={String(config.giftDueDays)} onChange={(event) => setConfig({ ...config, giftDueDays: event.target.value })} /></FormField>
        <FormField id="terms" label="Terms and conditions"><TextArea id="terms" rows={6} value={config.terms} onChange={(event) => setConfig({ ...config, terms: event.target.value })} /></FormField>
        <FormField id="photo" label="Photo consent clause"><TextArea id="photo" rows={4} value={config.photoConsentClause} onChange={(event) => setConfig({ ...config, photoConsentClause: event.target.value })} /></FormField>
        <button type="button" className="btn" onClick={() => setNotice(saveConfig({ ...config, giftDueDays: Number(config.giftDueDays) }).error || 'Saved.')}>Save configuration</button>
      </SectionCard>
      <SectionCard title="Referral point rules" action={<button type="button" className="btn" onClick={() => setRule({ name: '', points: 1, perAmount: 1000, effectiveDate: new Date().toISOString().slice(0, 10), status: 'Active', description: '' })}>Add rule</button>}>
        {state.pointRules.map((item) => (
          <p key={item.id} className="inline-actions" style={{ justifyContent: 'flex-start', flexWrap: 'wrap' }}>
            <span>{item.name} · {describeRule(item, formatMoney)} · from {formatDate(item.effectiveDate)} · <StatusPill value={item.status} /></span>
            <IconButton icon="edit" label="Edit" onClick={() => setRule(item)} />
            <IconButton icon="trash" label="Delete" onClick={() => setRemoveId(item.id)} />
          </p>
        ))}
        <p className="muted">Points already awarded: {state.pointAwards.reduce((sum, item) => sum + item.points, 0)} across {state.pointAwards.length} award{state.pointAwards.length === 1 ? '' : 's'}.</p>
      </SectionCard>
      <SectionCard title="Demo data">
        <p>Reset clears every change made in this browser and restores the sample bookings.</p>
        <button type="button" className="btn btn-danger" onClick={() => setConfirmReset(true)}>Reset demo data</button>
      </SectionCard>
      <Modal open={Boolean(rule)} title={rule?.id ? 'Edit rule' : 'Add rule'} onClose={() => setRule(null)}>
        {rule ? (
          <>
            <FormField id="rn" label="Configuration name" required><TextInput id="rn" value={rule.name} onChange={(event) => setRule({ ...rule, name: event.target.value })} /></FormField>
            <div className="rule-calc">
              <FormField id="rp" label="Points awarded" required><TextInput id="rp" inputMode="numeric" value={String(rule.points)} onChange={(event) => setRule({ ...rule, points: event.target.value })} /></FormField>
              <span className="rule-calc-for">for every</span>
              <FormField id="rpa" label="Net trip amount (₹)" required><TextInput id="rpa" inputMode="numeric" value={String(rule.perAmount ?? '')} onChange={(event) => setRule({ ...rule, perAmount: event.target.value })} /></FormField>
            </div>
            <p className="rule-example">
              Points are calculated on the net amount of the referred trip and awarded once, after the trip is completed.
              {Number(rule.perAmount) > 0 ? ` Example: a ${formatMoney(210000)} trip earns ${calcReferralPoints({ points: Number(rule.points), perAmount: Number(rule.perAmount) }, 210000)} points.` : ''}
            </p>
            <FormField id="rd" label="Effective date" required><input id="rd" className="control" type="date" value={rule.effectiveDate} onChange={(event) => setRule({ ...rule, effectiveDate: event.target.value })} /></FormField>
            <FormField id="rs" label="Status"><select id="rs" className="select-control" value={rule.status} onChange={(event) => setRule({ ...rule, status: event.target.value })}><option>Active</option><option>Inactive</option></select></FormField>
            <FormField id="rdesc" label="Description"><TextArea id="rdesc" value={rule.description} onChange={(event) => setRule({ ...rule, description: event.target.value })} /></FormField>
            <div className="modal-actions"><button type="button" className="btn" onClick={() => { const result = savePointRule({ ...rule, points: Number(rule.points), perAmount: Number(rule.perAmount) }); setNotice(result.error || ''); if (result.ok) setRule(null); }}>Save rule</button></div>
          </>
        ) : null}
      </Modal>
      <ConfirmDialog open={Boolean(removeId)} title="Delete rule" danger confirmLabel="Delete" message="Rules that have already awarded points cannot be deleted. Mark them inactive instead." onClose={() => setRemoveId(null)} onConfirm={() => { setNotice(deletePointRule({ id: removeId }).error || ''); setRemoveId(null); }} />
      <ConfirmDialog open={confirmReset} title="Reset demo data" danger confirmLabel="Reset" message="This replaces the current mock records with the original sample set." onClose={() => setConfirmReset(false)} onConfirm={() => { resetDemo(); setConfirmReset(false); setNotice('Demo data restored.'); }} />
    </div>
  );
}
