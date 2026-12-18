import * as T from 'three/webgpu'
import type { GiftId } from './gifts'
import { starGeometry } from './fir'
import { V } from './common'

export function keepsake(id: GiftId) {
  const root = new T.Group()
  const foil = new T.MeshStandardMaterial({ color: 0xffd789, metalness: 0.8, roughness: 0.24, emissive: 0x7d3908 })
  const china = new T.MeshStandardMaterial({ color: 0xffeed1, roughness: 0.38 })
  const blue = new T.MeshStandardMaterial({ color: 0x112651, roughness: 0.47 })
  function add(geo: T.BufferGeometry, mat: T.Material, x = 0, y = 0, z = 0) {
    const mesh = new T.Mesh(geo,mat)
    mesh.position.set(x,y,z)
    root.add(mesh)
    return mesh
  }
  function star(scale: number, x=0,y=0,z=0, material:T.Material=foil) {
    const shape = add(starGeometry(),material,x,y,z)
    shape.scale.setScalar(scale)
    shape.material.side = T.DoubleSide
  }
  if (id === 'crystal') {
    const glass = new T.MeshPhysicalMaterial({
      color: 0xafecff, metalness: 0.23, roughness: .06, flatShading: true,
      transmission: .72, ior: 1.65, thickness: .4, envMapIntensity: 2.2, clearcoat: 1,
    })
    const jewel = add(new T.OctahedronGeometry(.32,1),glass)
    jewel.scale.set(.84,1.34,.84)
    star(.17)
    const ring = add(new T.TorusGeometry(.36,.009,8,64),foil)
    ring.rotation.set(1.05,.2,-.4)
  } else if (id === 'celestial') {
    const brightGold = new T.MeshBasicMaterial({color:0xc59b5d})
    star(.42,0,0,0,brightGold)
    for (let i=0;i<3;i++) {
      const ring = add(new T.TorusGeometry(.36+i*.041,.006,6,64),brightGold)
      ring.rotation.set(.46+i*.52,.24+i*.61,0)
    }
  } else if (id === 'music') {
    add(new T.CylinderGeometry(.34,.36,.15,36),blue,0,-.17)
    add(new T.CylinderGeometry(.35,.35,.03,36),foil,0,-.095)
    add(new T.CylinderGeometry(.025,.025,.41,12),foil,0,.1)
    add(new T.ConeGeometry(.37,.2,16),china,0,.36)
    star(.095,0,.52)
    for (let i=0;i<5;i++) {
      const a=i*Math.PI*.4
      const x=Math.cos(a)*.23, z=Math.sin(a)*.23
      add(new T.CylinderGeometry(.007,.007,.21,6),foil,x,.17,z)
      add(new T.SphereGeometry(.067,16,12),i%2 ? foil : china,x,.06,z)
    }
  } else if (id === 'secret') {
    // Miniature snow globe.
    add(new T.CylinderGeometry(.27,.31,.095,40),foil,0,-.23)
    add(new T.SphereGeometry(.34,36,24),new T.MeshPhysicalMaterial({
      color:0x9ac4ff,transparent:true,opacity:.23,clearcoat:1,roughness:.08,metalness:.22,
    }))
    for (let i=0;i<3;i++) add(new T.ConeGeometry(.19-.04*i,.24,10),china,0,-.055+.094*i)
    star(.07,0,.24)
    for(let i=0;i<27;i++) {
      const point = new V(Math.sin(i*9),Math.cos(i*17),Math.sin(i*7)).setLength(.27)
      add(new T.SphereGeometry(.012,6,5),foil,...point.toArray())
    }
  } else if (id === 'wish') {
    add(new T.BoxGeometry(1.04,.59,.024), china)
    star(.146,0,0,.02)
    for (const sign of [-1,1]) {
      add(new T.BoxGeometry(.974,.009,.009),foil,0,sign*.257,.016)
      add(new T.BoxGeometry(.009,.514,.009),foil,sign*.482,0,.016)
    }
  }
  return root
}
