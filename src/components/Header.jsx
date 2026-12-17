import { Bell } from 'lucide-react'

function Header({ title, subtitle }) {

  const fecha = new Intl.DateTimeFormat('es-AR', {
    month: 'long',
    year: 'numeric'
  }).format(new Date())

  return (
    <header className="topbar">

      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>

      <div className="topbar-right">

        <button className="notification-button">
          <Bell size={19} />
        </button>

        <span className="date">{fecha}</span>

      </div>

    </header>
  )
}

export default Header