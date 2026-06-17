'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { isAxiosError } from 'axios';
import type { User } from '@finvault/shared';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import {
  profileSchema,
  changePasswordSchema,
  type ProfileValues,
  type ChangePasswordValues,
} from '@/lib/validations/auth';
import { PasswordStrength } from '@/components/auth/password-strength';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function ProfilePage() {
  const { user, updateUser } = useAuth();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Perfil</h1>
        <p className="text-muted-foreground">Gestiona tu cuenta y tu seguridad</p>
      </div>
      {user && <ProfileForm user={user} onUpdated={updateUser} />}
      <PasswordForm />
    </div>
  );
}

function ProfileForm({ user, onUpdated }: { user: User; onUpdated: (u: User) => void }) {
  const [message, setMessage] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: user.name ?? '' },
  });

  async function onSubmit(values: ProfileValues) {
    setMessage(null);
    const { data } = await api.patch<{ user: User }>('/users/me', values);
    onUpdated(data.user);
    setMessage('Perfil actualizado');
  }

  const initials = (user.name ?? user.email).slice(0, 2).toUpperCase();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Información personal</CardTitle>
        <CardDescription>
          {user.email}
          {user.emailVerified ? ' · verificado' : ' · sin verificar'} · rol {user.role}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="mb-4 flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-lg font-semibold text-primary-foreground">
            {initials}
          </div>
          <span className="text-sm text-muted-foreground">
            La subida de foto llegará en una fase posterior.
          </span>
        </div>
        <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Nombre</Label>
            <Input id="name" {...register('name')} />
            {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
          </div>
          {message && <p className="text-sm text-green-600">{message}</p>}
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Guardando…' : 'Guardar cambios'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function PasswordForm() {
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordValues>({ resolver: zodResolver(changePasswordSchema) });

  const newPassword = watch('newPassword') ?? '';

  async function onSubmit(values: ChangePasswordValues) {
    setMessage(null);
    setError(null);
    try {
      await api.post('/users/me/password', values);
      setMessage('Contraseña actualizada');
      reset();
    } catch (err) {
      setError(
        isAxiosError(err) && err.response?.status === 401
          ? 'La contraseña actual no es correcta'
          : 'No se pudo cambiar la contraseña',
      );
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Cambiar contraseña</CardTitle>
        <CardDescription>Se cerrarán tus otras sesiones por seguridad</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="currentPassword">Contraseña actual</Label>
            <Input
              id="currentPassword"
              type="password"
              autoComplete="current-password"
              {...register('currentPassword')}
            />
            {errors.currentPassword && (
              <p className="text-xs text-destructive">{errors.currentPassword.message}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="newPassword">Nueva contraseña</Label>
            <Input
              id="newPassword"
              type="password"
              autoComplete="new-password"
              {...register('newPassword')}
            />
            <PasswordStrength password={newPassword} />
            {errors.newPassword && (
              <p className="text-xs text-destructive">{errors.newPassword.message}</p>
            )}
          </div>
          {message && <p className="text-sm text-green-600">{message}</p>}
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Actualizando…' : 'Cambiar contraseña'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
