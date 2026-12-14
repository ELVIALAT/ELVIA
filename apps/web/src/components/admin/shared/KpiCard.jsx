import React from 'react'

const KpiCard = ({ label, value, sub, icon: Icon, color = 'blue' }) => {
  const themes = {
    blue:   'text-indigo-400 bg-indigo-500/10 border-indigo-500/20 shadow-indigo-900/10',
    green:  'text-emerald-400 bg-emerald-500/10 border-emerald-500/20 shadow-emerald-900/10',
    amber:  'text-amber-400 bg-amber-500/10 border-amber-500/20 shadow-amber-900/10',
    purple: 'text-violet-400 bg-violet-500/10 border-violet-500/20 shadow-violet-900/10',
    rose:   'text-rose-400 bg-rose-500/10 border-rose-500/20 shadow-rose-900/10',
    cyan:   'text-cyan-400 bg-cyan-500/10 border-cyan-500/20 shadow-cyan-900/10',
  }

  const theme = themes[color] || themes.blue
  const colorBase = theme.split(' ')[0]
  const accentCls = theme.split(' ').slice(1, 3).join(' ')

  return (
    <div className="bg-white group-[.admin-dark]/admin:bg-[#111827] rounded-3xl p-5 border border-slate-200 group-[.admin-dark]/admin:border-gray-800 shadow-xl transition-all hover:border-slate-300 group-[.admin-dark]/admin:hover:border-gray-700 group hover:-translate-y-1 duration-300 min-w-0">
      <div className="flex items-start justify-between gap-3 mb-4">
        <p className="text-[10px] font-black uppercase tracking-[0.12em] leading-snug min-w-0 flex-1 break-words text-slate-500 group-[.admin-dark]/admin:text-slate-400">
          {label}
        </p>
        {Icon && (
          <div className={`p-2.5 rounded-2xl border shrink-0 ${accentCls} group-hover:scale-110 transition-transform duration-500`}>
            <Icon size={18} weight="duotone" className={colorBase} />
          </div>
        )}
      </div>

      <div className="flex items-baseline gap-2">
        <p className="text-3xl font-black text-slate-900 group-[.admin-dark]/admin:text-white tracking-tighter italic">
          {value}
        </p>
      </div>

      {sub && (
        <div className="mt-4 flex items-center gap-2 min-w-0">
          <div className={`h-1.5 w-1.5 rounded-full shrink-0 ${colorBase.replace('text-', 'bg-')}`} />
          <p className="text-[10px] text-slate-500 group-[.admin-dark]/admin:text-slate-400 font-black uppercase tracking-wide italic leading-snug break-words">{sub}</p>
        </div>
      )}
    </div>
  )
}

export default KpiCard
