function SummaryCard({ title, amount, description, icon: Icon, highlight }) {

  return (
    <div className={`summary-card ${highlight ? 'highlight' : ''}`}>

      <div className="card-heading">
        <span>{title}</span>
        {Icon && <Icon size={19} />}
      </div>

      <h2>{amount}</h2>

      <small>{description}</small>

    </div>
  )
}

export default SummaryCard