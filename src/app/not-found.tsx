import { redirect } from 'next/navigation'

export default function NotFound() {
  redirect('/errors/404.html')
}
