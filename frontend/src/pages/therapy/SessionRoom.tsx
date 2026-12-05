import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { errorMessage } from '../../api/baseApi';
import { useJoinBookingMutation, useJoinGroupSessionQuery } from '../../api/therapyApi';
import type { JoinInfo } from '../../api/types';
import { CallRoom } from '../../components/CallRoom';
import { Alert, Button, Spinner } from '../../components/kit';

function NotOpen({ error }: { error: unknown }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <div className="container-page max-w-xl py-16">
      <Alert tone="warning">{errorMessage(error)}</Alert>
      <Button variant="secondary" className="mt-4" onClick={() => navigate(-1)}>{t('common.back')}</Button>
    </div>
  );
}

/** 1-to-1 therapy session: a secure call between the client and the therapist. */
export default function SessionRoom({ asTherapist = false }: { asTherapist?: boolean }) {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const [join, { error }] = useJoinBookingMutation();
  const [info, setInfo] = useState<JoinInfo | null>(null);

  useEffect(() => {
    join({ id, asTherapist })
      .unwrap()
      .then(setInfo)
      .catch(() => undefined);
  }, [id, asTherapist, join]);

  if (error) return <NotOpen error={error} />;
  if (!info) return <Spinner />;
  return (
    <CallRoom
      kind="booking"
      id={id}
      title={t('call.sessionTitle')}
      iceServers={info.iceServers}
      onLeave={() => navigate(asTherapist ? '/therapist' : `/my/sessions/${id}`)}
    />
  );
}

/** Live group therapy session: the group's therapist hosts, approved members join. */
export function GroupSessionRoom({ asHost = false }: { asHost?: boolean }) {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { data, error, isLoading } = useJoinGroupSessionQuery(id, { refetchOnFocus: false });
  if (isLoading) return <Spinner />;
  if (error || !data) return <NotOpen error={error} />;
  return (
    <CallRoom
      kind="group"
      id={id}
      title={data.groupName}
      isHost={asHost && data.role === 'host'}
      iceServers={data.iceServers}
      onLeave={() => navigate(asHost ? '/therapist' : '/my/sessions')}
    />
  );
}
