import React from 'react'

function Navheader() {
  return (
    <header className="text-center">
      <h1 
      className="text-4xl font-extrabold bg-gradient-to-r from-purple-300 via-red-400 to-pink-500 text-transparent bg-clip-text inline-block" 
      style={{ filter: 'drop-shadow(0 0 10px rgba(230, 200, 50, 0.5))' }}
      >
      CUYFACE | PREDICT YOUR FACE
      </h1>

      <p className='text-gray-300'>Ramal Berdasarkan muka lu</p>
    </header>
  )
}

export default Navheader