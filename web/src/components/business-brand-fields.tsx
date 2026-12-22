import { brandGroups, type BrandFieldKey } from "@/lib/business-brand";

export default function BusinessBrandFields({ values, disabled, onChange }: { values: Record<string,string>; disabled:boolean; onChange:(key:BrandFieldKey,value:string)=>void }) {
  return <div className="brand-profile-groups sandbox-field-wide">
    <p className="brand-profile-intro">ระบุเฉพาะข้อมูลที่ตรงกับธุรกิจจริง · ทุกช่องไม่บังคับ</p>
    {brandGroups.map(group => <section className="brand-profile-card" key={group.title}>
      <header><h3>{group.title}</h3><p>{group.description}</p></header>
      <div className="brand-profile-fields">{group.fields.map(field => <label className="profile-field brand-profile-field" key={field.key}>
        <span>{field.label}</span>
        <textarea rows={3} maxLength={10000} value={values[field.key]??""} placeholder={field.placeholder} disabled={disabled} onChange={event=>onChange(field.key,event.target.value)}/>
      </label>)}</div>
    </section>)}
  </div>;
}
