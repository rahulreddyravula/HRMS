import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AtSign,
  BellRing,
  Calendar,
  CheckSquare,
  Clock,
  Download,
  Hash,
  Megaphone,
  MessageSquare,
  MessagesSquare,
  Paperclip,
  Pin,
  Plus,
  Reply,
  Send,
  Video,
  Wifi,
} from 'lucide-react';
import { toast } from 'sonner';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import Select from '../../components/common/Select';
import StatusBadge from '../../components/common/StatusBadge';
import { useAuth } from '../../hooks/useAuth';
import { useRealtime } from '../../app/RealtimeContext';
import { canManageChannels, canViewEmployeeDirectory } from '../../utils/permissions';
import { formatDate, formatDateTime } from '../../utils/dateUtils';
import { extractApiErrorMessage, formatFullName, getInitials } from '../../utils/formatters';
import { getEmployees } from '../employees/employeeApi';
import { downloadDocumentFile, uploadDocument } from '../documents/documentsApi';
import HuddleModal from './HuddleModal';
import {
  addTaskComment,
  addTaskSubtask,
  createChannel,
  createMeeting,
  createTask,
  getChannelMessages,
  getChannels,
  getDirectMessages,
  getDmPeers,
  getMeetings,
  getTasks,
  logTaskTime,
  postMessage,
  sendDirectMessage,
  toggleMessageReaction,
  togglePinMessage,
  toggleTaskSubtask,
  updateMeetingStatus,
  updateTask,
} from './collaborationApi';

const TASK_COLUMNS = [
  { key: 'todo', label: 'To Do' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'in_review', label: 'In Review' },
  { key: 'done', label: 'Done' },
];

const QUICK_EMOJIS = ['👍', '❤️', '🎉'];

export const WorkspaceHubPage = () => {
  const { role, user, employee } = useAuth();
  const {
    wsConnected,
    onlineCount,
    wsRef,
    webNotificationPermission,
    enableWebNotifications,
    sendEvent,
    subscribeMessages,
  } = useRealtime();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const canCreateChannels = canManageChannels(role);
  const canLoadDirectory = canViewEmployeeDirectory(role);

  const [activeTab, setActiveTab] = useState(() => {
    const paramTab = searchParams.get('tab');
    return ['channels', 'dm', 'tasks', 'meetings'].includes(paramTab) ? paramTab : 'channels';
  });
  const [selectedChannelId, setSelectedChannelId] = useState(
    () => searchParams.get('channel') || ''
  );
  const [selectedPeerUserId, setSelectedPeerUserId] = useState(
    () => searchParams.get('peer') || ''
  );
  const [messageInput, setMessageInput] = useState('');
  const [dmInput, setDmInput] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [channelModalOpen, setChannelModalOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [activeTask, setActiveTask] = useState(null);
  const [subtaskInput, setSubtaskInput] = useState('');
  const [commentInput, setCommentInput] = useState('');
  const [timeMinutes, setTimeMinutes] = useState('30');
  const [timeNote, setTimeNote] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState([]);
  const [dmAttachments, setDmAttachments] = useState([]);
  const [mentionPickerOpen, setMentionPickerOpen] = useState(false);
  const [huddleState, setHuddleState] = useState({ open: false, roomId: '', title: '' });
  const [meetingModalOpen, setMeetingModalOpen] = useState(false);
  const [meetingForm, setMeetingForm] = useState({
    title: '',
    meetingType: 'project',
    startTime: '',
    endTime: '',
    description: '',
  });

  const [typingBanner, setTypingBanner] = useState('');
  const typingTimerRef = useRef(null);

  const [channelForm, setChannelForm] = useState({
    name: '',
    description: '',
    type: 'project',
  });

  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    assigneeId: '',
    priority: 'medium',
    dueDate: '',
  });

  useEffect(() => {
    const unsubscribe = subscribeMessages((data) => {
      if (data.type === 'typing') {
        setTypingBanner(`${data.userName || 'Teammate'} is typing...`);
        if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
        typingTimerRef.current = setTimeout(() => setTypingBanner(''), 2200);
      }
    });
    return () => {
      unsubscribe();
      if (typingTimerRef.current) {
        clearTimeout(typingTimerRef.current);
        typingTimerRef.current = null;
      }
    };
  }, [subscribeMessages]);

  const channelsQuery = useQuery({
    queryKey: ['collaboration', 'channels'],
    queryFn: getChannels,
  });

  const channels = channelsQuery.data?.data?.channels || [];

  useEffect(() => {
    if (!selectedChannelId && channels.length > 0) {
      setSelectedChannelId(channels[0]._id);
    }
  }, [channels, selectedChannelId]);

  const activeChannel = channels.find((c) => c._id === selectedChannelId) || null;

  const messagesQuery = useQuery({
    queryKey: ['collaboration', 'messages', selectedChannelId],
    queryFn: () => getChannelMessages(selectedChannelId),
    enabled: activeTab === 'channels' && Boolean(selectedChannelId),
    refetchInterval: wsConnected ? false : 8000,
  });

  const dmPeersQuery = useQuery({
    queryKey: ['collaboration', 'dm-peers'],
    queryFn: getDmPeers,
  });

  const meetingsQuery = useQuery({
    queryKey: ['collaboration', 'meetings'],
    queryFn: getMeetings,
    enabled: activeTab === 'meetings',
  });

  const dmPeers = dmPeersQuery.data?.data?.peers || [];
  const totalChannelUnread = channels.reduce((sum, ch) => sum + (ch.unreadCount || 0), 0);
  const totalDmUnread = dmPeers.reduce((sum, peer) => sum + (peer.unreadCount || 0), 0);

  useEffect(() => {
    const paramTab = searchParams.get('tab');
    const paramChannel = searchParams.get('channel');
    const paramPeer = searchParams.get('peer');
    if (paramTab && ['channels', 'dm', 'tasks', 'meetings'].includes(paramTab)) {
      setActiveTab(paramTab);
    }
    if (paramChannel) {
      setSelectedChannelId(paramChannel);
    }
    if (paramPeer) {
      setSelectedPeerUserId(paramPeer);
    }
    if (paramTab || paramChannel || paramPeer) {
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (activeTab === 'dm' && !selectedPeerUserId && dmPeers.length > 0) {
      setSelectedPeerUserId(dmPeers[0].userId);
    }
  }, [activeTab, dmPeers, selectedPeerUserId]);

  const dmThreadQuery = useQuery({
    queryKey: ['collaboration', 'dm', selectedPeerUserId],
    queryFn: () => getDirectMessages(selectedPeerUserId),
    enabled: activeTab === 'dm' && Boolean(selectedPeerUserId),
    refetchInterval: wsConnected ? false : 6000,
  });

  useEffect(() => {
    if (activeTab === 'channels' && selectedChannelId && messagesQuery.dataUpdatedAt > 0) {
      queryClient.invalidateQueries({ queryKey: ['collaboration', 'channels'] });
      queryClient.invalidateQueries({ queryKey: ['collaboration', 'unread-summary'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    }
  }, [activeTab, selectedChannelId, messagesQuery.dataUpdatedAt, queryClient]);

  useEffect(() => {
    if (activeTab === 'dm' && selectedPeerUserId && dmThreadQuery.dataUpdatedAt > 0) {
      queryClient.invalidateQueries({ queryKey: ['collaboration', 'dm-peers'] });
      queryClient.invalidateQueries({ queryKey: ['collaboration', 'unread-summary'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    }
  }, [activeTab, selectedPeerUserId, dmThreadQuery.dataUpdatedAt, queryClient]);

  const tasksQuery = useQuery({
    queryKey: ['collaboration', 'tasks'],
    queryFn: () => getTasks({ page: 1, limit: 100 }),
    enabled: activeTab === 'tasks',
  });

  const employeesQuery = useQuery({
    queryKey: ['employees', 'collab-select'],
    queryFn: () => getEmployees({ page: 1, limit: 100 }),
    enabled: canLoadDirectory && taskModalOpen,
  });

  const employeeOptions = (employeesQuery.data?.data?.employees || []).map((emp) => ({
    value: emp._id,
    label: `${formatFullName(emp)} (${emp.employeeCode})`,
  }));

  const emitTyping = (extra = {}) => {
    sendEvent({
      type: 'typing',
      userName: formatFullName(employee || user),
      ...extra,
    });
  };

  const createChannelMutation = useMutation({
    mutationFn: createChannel,
    onSuccess: (res) => {
      toast.success('Channel created.');
      setChannelModalOpen(false);
      setChannelForm({ name: '', description: '', type: 'project' });
      queryClient.invalidateQueries({ queryKey: ['collaboration', 'channels'] });
      if (res.data?.channel?._id) setSelectedChannelId(res.data.channel._id);
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const postMessageMutation = useMutation({
    mutationFn: ({ channelId, content, parentMessageId, attachments }) =>
      postMessage(channelId, {
        content,
        ...(parentMessageId ? { parentMessageId } : {}),
        ...(attachments?.length ? { attachments } : {}),
      }),
    onSuccess: () => {
      setMessageInput('');
      setPendingAttachments([]);
      setReplyTo(null);
      queryClient.invalidateQueries({
        queryKey: ['collaboration', 'messages', selectedChannelId],
      });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const handleAttachFile = async (file, target = 'channel') => {
    try {
      const res = await uploadDocument({ file, category: 'attachment' });
      const doc = res.data?.document;
      if (!doc) return;
      const item = {
        documentId: doc._id,
        fileName: doc.fileName,
        mimeType: doc.mimeType,
        sizeBytes: doc.sizeBytes,
      };
      if (target === 'dm') {
        setDmAttachments((prev) => [...prev, item]);
      } else {
        setPendingAttachments((prev) => [...prev, item]);
      }
      toast.success(`Attached ${doc.fileName}`);
    } catch (err) {
      toast.error(extractApiErrorMessage(err, 'Failed to attach file.'));
    }
  };

  const reactMutation = useMutation({
    mutationFn: ({ messageId, emoji }) => toggleMessageReaction(messageId, emoji),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['collaboration', 'messages', selectedChannelId],
      });
    },
  });

  const pinMutation = useMutation({
    mutationFn: togglePinMessage,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['collaboration', 'messages', selectedChannelId],
      });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const sendDmMutation = useMutation({
    mutationFn: ({ peerUserId, content, attachments }) =>
      sendDirectMessage(peerUserId, content, attachments),
    onSuccess: () => {
      setDmInput('');
      setDmAttachments([]);
      queryClient.invalidateQueries({
        queryKey: ['collaboration', 'dm', selectedPeerUserId],
      });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const createMeetingMutation = useMutation({
    mutationFn: createMeeting,
    onSuccess: () => {
      toast.success('Meeting scheduled.');
      setMeetingModalOpen(false);
      setMeetingForm({
        title: '',
        meetingType: 'project',
        startTime: '',
        endTime: '',
        description: '',
      });
      queryClient.invalidateQueries({ queryKey: ['collaboration', 'meetings'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const meetingStatusMutation = useMutation({
    mutationFn: ({ id, status }) => updateMeetingStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['collaboration', 'meetings'] });
    },
  });

  const createTaskMutation = useMutation({
    mutationFn: createTask,
    onSuccess: () => {
      toast.success('Task created.');
      setTaskModalOpen(false);
      setTaskForm({
        title: '',
        description: '',
        assigneeId: '',
        priority: 'medium',
        dueDate: '',
      });
      queryClient.invalidateQueries({ queryKey: ['collaboration', 'tasks'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const updateTaskMutation = useMutation({
    mutationFn: ({ id, status }) => updateTask(id, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['collaboration', 'tasks'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const addSubtaskMutation = useMutation({
    mutationFn: ({ id, title }) => addTaskSubtask(id, title),
    onSuccess: (res) => {
      setSubtaskInput('');
      setActiveTask(res.data?.task || activeTask);
      queryClient.invalidateQueries({ queryKey: ['collaboration', 'tasks'] });
    },
  });

  const toggleSubtaskMutation = useMutation({
    mutationFn: ({ id, subtaskId }) => toggleTaskSubtask(id, subtaskId),
    onSuccess: (res) => {
      setActiveTask(res.data?.task || activeTask);
      queryClient.invalidateQueries({ queryKey: ['collaboration', 'tasks'] });
    },
  });

  const addCommentMutation = useMutation({
    mutationFn: ({ id, text }) => addTaskComment(id, text),
    onSuccess: (res) => {
      setCommentInput('');
      setActiveTask(res.data?.task || activeTask);
      queryClient.invalidateQueries({ queryKey: ['collaboration', 'tasks'] });
    },
  });

  const logTimeMutation = useMutation({
    mutationFn: ({ id, minutes, note }) => logTaskTime(id, { minutes, note }),
    onSuccess: (res) => {
      setTimeNote('');
      setActiveTask(res.data?.task || activeTask);
      toast.success('Time logged.');
      queryClient.invalidateQueries({ queryKey: ['collaboration', 'tasks'] });
    },
  });

  const messages = messagesQuery.data?.data?.messages || [];
  const rootMessages = messages.filter((m) => !m.parentMessageId);
  const repliesByParent = messages.reduce((acc, m) => {
    if (m.parentMessageId) {
      const k = String(m.parentMessageId);
      acc[k] = acc[k] || [];
      acc[k].push(m);
    }
    return acc;
  }, {});

  const tasks = tasksQuery.data?.data?.tasks || [];
  const canPostToActiveChannel =
    activeChannel?.type !== 'announcement' || canCreateChannels;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="ph-page-title">Team Communication & Tasks</h1>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                wsConnected
                  ? 'bg-success-light text-success'
                  : 'bg-surface-subtle text-muted'
              }`}
            >
              <Wifi className="h-3 w-3" />
              {wsConnected ? `Live (${onlineCount} online)` : 'Sync active'}
            </span>
          </div>
          <p className="ph-page-subtitle">
            Live channels, threaded replies, 1-on-1 direct messages, and task board with subtasks & time logs
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {webNotificationPermission === 'default' && (
            <Button
              variant="secondary"
              onClick={async () => {
                const res = await enableWebNotifications();
                if (res === 'granted') {
                  toast.success('Desktop browser notifications enabled');
                } else if (res === 'denied') {
                  toast.error('Desktop notifications blocked in browser settings');
                }
              }}
            >
              <BellRing className="h-4 w-4" />
              Enable Desktop Alerts
            </Button>
          )}
          {canCreateChannels && activeTab === 'channels' && (
            <Button onClick={() => setChannelModalOpen(true)}>
              <Plus className="h-4 w-4" />
              New Channel
            </Button>
          )}
          {activeTab === 'tasks' && (
            <Button onClick={() => setTaskModalOpen(true)}>
              <Plus className="h-4 w-4" />
              New Task
            </Button>
          )}
          {activeTab === 'meetings' && (
            <Button onClick={() => setMeetingModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Schedule Meeting
            </Button>
          )}
        </div>
      </div>

      <div className="ph-tab-strip">
        <Button
          size="sm"
          variant={activeTab === 'channels' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('channels')}
        >
          <MessageSquare className="h-4 w-4" />
          Channels & Threads
          {totalChannelUnread > 0 && (
            <span className="ml-1 inline-flex min-w-5 items-center justify-center rounded-full bg-danger px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
              {totalChannelUnread > 99 ? '99+' : totalChannelUnread}
            </span>
          )}
        </Button>
        <Button
          size="sm"
          variant={activeTab === 'dm' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('dm')}
        >
          <MessagesSquare className="h-4 w-4" />
          Direct Messages
          {totalDmUnread > 0 && (
            <span className="ml-1 inline-flex min-w-5 items-center justify-center rounded-full bg-danger px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
              {totalDmUnread > 99 ? '99+' : totalDmUnread}
            </span>
          )}
        </Button>
        <Button
          size="sm"
          variant={activeTab === 'tasks' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('tasks')}
        >
          <CheckSquare className="h-4 w-4" />
          Task Board
        </Button>
        <Button
          size="sm"
          variant={activeTab === 'meetings' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('meetings')}
        >
          <Calendar className="h-4 w-4" />
          Meetings & Calendar
        </Button>
      </div>

      {activeTab === 'channels' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
          <div className="ph-card-padded space-y-2 lg:col-span-1">
            <h2 className="ph-section-title mb-2">Channels</h2>
            {channels.map((ch) => {
              const Icon = ch.type === 'announcement' ? Megaphone : Hash;
              const isSelected = ch._id === selectedChannelId;
              const unread = ch.unreadCount || 0;
              return (
                <button
                  key={ch._id}
                  type="button"
                  onClick={() => setSelectedChannelId(ch._id)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors ${
                    isSelected
                      ? 'bg-primary-light text-primary'
                      : 'text-ink hover:bg-surface-subtle'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{ch.name}</span>
                  </span>
                  {unread > 0 && !isSelected && (
                    <span className="shrink-0 rounded-full bg-danger px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                      {unread > 99 ? '99+' : unread}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="ph-card flex h-[560px] flex-col overflow-hidden lg:col-span-3">
            <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
              <div>
                <h3 className="font-semibold text-ink">
                  #{activeChannel?.name || 'channel'}
                </h3>
                <p className="text-xs text-muted">
                  {typingBanner || activeChannel?.description || 'Team channel'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {activeChannel?.type && <StatusBadge status={activeChannel.type} />}
                {activeChannel && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      setHuddleState({
                        open: true,
                        roomId: `channel-${activeChannel._id}`,
                        title: `#${activeChannel.name}`,
                      })
                    }
                  >
                    <Video className="h-3.5 w-3.5" />
                    Huddle
                  </Button>
                )}
              </div>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              {rootMessages.length === 0 ? (
                <p className="text-center text-sm text-muted">
                  No messages yet. Start the conversation below!
                </p>
              ) : (
                rootMessages.map((msg) => {
                  const sender = msg.senderEmployeeId || msg.senderId;
                  const threadReplies = repliesByParent[String(msg._id)] || [];
                  return (
                    <div
                      key={msg._id}
                      className={`rounded-xl border p-3.5 ${
                        msg.isPinned
                          ? 'border-primary/40 bg-primary-light/30'
                          : 'border-border bg-surface-subtle/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-light text-xs font-bold text-primary">
                            {getInitials(sender)}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-ink">
                                {formatFullName(sender)}
                              </span>
                              {msg.isAnnouncement && (
                                <span className="ph-badge ph-badge-warning">Announcement</span>
                              )}
                              {msg.isPinned && (
                                <span className="ph-badge ph-badge-info">Pinned</span>
                              )}
                            </div>
                            <p className="text-[11px] text-muted">
                              {formatDateTime(msg.createdAt)}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setReplyTo(msg)}
                            title="Reply in thread"
                            className="rounded p-1 text-muted hover:bg-surface-hover hover:text-ink"
                          >
                            <Reply className="h-3.5 w-3.5" />
                          </button>
                          {canCreateChannels && (
                            <button
                              type="button"
                              onClick={() => pinMutation.mutate(msg._id)}
                              title={msg.isPinned ? 'Unpin' : 'Pin'}
                              className="rounded p-1 text-muted hover:bg-surface-hover hover:text-ink"
                            >
                              <Pin className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="mt-2 whitespace-pre-wrap text-sm text-ink">
                        {msg.content}
                      </p>

                      {msg.attachments?.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {msg.attachments.map((att, idx) => (
                            <button
                              key={`${att.documentId}-${idx}`}
                              type="button"
                              onClick={() =>
                                downloadDocumentFile(att.documentId, att.fileName)
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-medium text-primary hover:bg-surface-hover"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>{att.fileName}</span>
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {QUICK_EMOJIS.map((emoji) => {
                          const match = (msg.reactions || []).find((r) => r.emoji === emoji);
                          const count = match?.userIds?.length || 0;
                          return (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() =>
                                reactMutation.mutate({ messageId: msg._id, emoji })
                              }
                              className={`rounded-full border px-2 py-0.5 text-xs transition-colors ${
                                count > 0
                                  ? 'border-primary/40 bg-primary-light text-primary'
                                  : 'border-border bg-surface text-muted hover:text-ink'
                              }`}
                            >
                              {emoji} {count > 0 ? count : ''}
                            </button>
                          );
                        })}
                      </div>

                      {threadReplies.length > 0 && (
                        <div className="mt-3 space-y-2 border-l-2 border-primary/30 pl-3">
                          {threadReplies.map((rep) => (
                            <div key={rep._id} className="text-xs">
                              <span className="font-semibold text-ink">
                                {formatFullName(rep.senderEmployeeId || rep.senderId)}
                              </span>
                              <span className="ml-2 text-muted">{rep.content}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {replyTo && (
              <div className="flex items-center justify-between bg-surface-subtle px-4 py-1.5 text-xs text-muted">
                <span className="truncate">
                  Replying to: <strong>{replyTo.content}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setReplyTo(null)}
                  className="font-medium text-primary hover:underline"
                >
                  Cancel
                </button>
              </div>
            )}

            {pendingAttachments.length > 0 && (
              <div className="flex flex-wrap gap-1.5 bg-surface-subtle px-3 py-1.5 text-xs">
                {pendingAttachments.map((att, idx) => (
                  <span
                    key={`${att.documentId}-${idx}`}
                    className="inline-flex items-center gap-1 rounded bg-primary-light px-2 py-0.5 text-primary"
                  >
                    <Paperclip className="h-3 w-3" />
                    {att.fileName}
                  </span>
                ))}
              </div>
            )}

            {mentionPickerOpen && (
              <div className="flex flex-wrap gap-1.5 border-t border-border bg-surface-subtle px-3 py-2">
                {dmPeers.slice(0, 8).map((peer) => (
                  <button
                    key={peer._id}
                    type="button"
                    onClick={() => {
                      setMessageInput(
                        (prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}@${peer.firstName} `
                      );
                      setMentionPickerOpen(false);
                    }}
                    className="rounded-md border border-border bg-surface px-2 py-1 text-xs text-ink hover:border-primary"
                  >
                    @{peer.firstName} ({peer.employeeCode})
                  </button>
                ))}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if ((!messageInput.trim() && pendingAttachments.length === 0) || !selectedChannelId)
                  return;
                postMessageMutation.mutate({
                  channelId: selectedChannelId,
                  content: messageInput.trim(),
                  parentMessageId: replyTo?._id || null,
                  attachments: pendingAttachments,
                });
              }}
              className="flex items-center gap-2 border-t border-border p-3"
            >
              <label className="ph-btn ph-btn-ghost ph-btn-sm cursor-pointer px-2" title="Attach file">
                <Paperclip className="h-4 w-4" />
                <input
                  type="file"
                  className="hidden"
                  accept=".png,.jpg,.jpeg,.webp,.pdf,.txt,.csv"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      void handleAttachFile(f, 'channel');
                      e.target.value = '';
                    }
                  }}
                />
              </label>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setMentionPickerOpen((p) => !p)}
                title="Mention teammate"
              >
                <AtSign className="h-4 w-4" />
              </Button>
              <Input
                value={messageInput}
                onChange={(e) => {
                  setMessageInput(e.target.value);
                  emitTyping({ channelId: selectedChannelId });
                }}
                disabled={!canPostToActiveChannel}
                placeholder={
                  canPostToActiveChannel
                    ? `Message #${activeChannel?.name || 'channel'} (use @name to mention)...`
                    : 'Only Admin, HR, or Managers can post announcements'
                }
              />
              <Button
                type="submit"
                disabled={
                  !canPostToActiveChannel ||
                  (!messageInput.trim() && pendingAttachments.length === 0)
                }
                isLoading={postMessageMutation.isPending}
              >
                <Send className="h-4 w-4" />
                Send
              </Button>
            </form>
          </div>
        </div>
      )}

      {activeTab === 'dm' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
          <div className="ph-card-padded space-y-2 lg:col-span-1">
            <h2 className="ph-section-title mb-2">Teammates</h2>
            {dmPeers.map((peer) => {
              const isOnline = Boolean(peer.isOnline);
              const isSelected = String(peer.userId) === String(selectedPeerUserId);
              const unread = peer.unreadCount || 0;
              return (
                <button
                  key={peer._id}
                  type="button"
                  onClick={() => setSelectedPeerUserId(peer.userId)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors ${
                    isSelected
                      ? 'bg-primary-light text-primary'
                      : 'text-ink hover:bg-surface-subtle'
                  }`}
                >
                  <span className="truncate">{formatFullName(peer)}</span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    {unread > 0 && !isSelected && (
                      <span className="rounded-full bg-danger px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                        {unread > 99 ? '99+' : unread}
                      </span>
                    )}
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${
                        isOnline ? 'bg-success' : 'bg-slate-300'
                      }`}
                      title={isOnline ? 'Online' : 'Offline'}
                    />
                  </span>
                </button>
              );
            })}
          </div>

          <div className="ph-card flex h-[520px] flex-col overflow-hidden lg:col-span-3">
            <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
              <h3 className="font-semibold text-ink">
                Direct Message —{' '}
                {formatFullName(
                  dmPeers.find((p) => String(p.userId) === String(selectedPeerUserId))
                )}
              </h3>
              {selectedPeerUserId && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    setHuddleState({
                      open: true,
                      roomId: `dm-${[String(user?._id), String(selectedPeerUserId)]
                        .sort()
                        .join('-')}`,
                      title: `DM Huddle`,
                    })
                  }
                >
                  <Video className="h-3.5 w-3.5" />
                  Call / Huddle
                </Button>
              )}
            </div>
            <div className="flex-1 space-y-2.5 overflow-y-auto p-5">
              {(dmThreadQuery.data?.data?.messages || []).map((dm) => {
                const isMine = String(dm.senderId) === String(user?._id);
                return (
                  <div
                    key={dm._id}
                    className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[75%] rounded-xl px-3.5 py-2 text-sm ${
                        isMine
                          ? 'bg-primary text-white'
                          : 'border border-border bg-surface-subtle text-ink'
                      }`}
                    >
                      <p>{dm.content}</p>
                      {dm.attachments?.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {dm.attachments.map((att, idx) => (
                            <button
                              key={`${att.documentId}-${idx}`}
                              type="button"
                              onClick={() =>
                                downloadDocumentFile(att.documentId, att.fileName)
                              }
                              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] underline ${
                                isMine
                                  ? 'bg-white/20 text-white'
                                  : 'border border-border bg-surface text-ink'
                              }`}
                            >
                              <Download className="h-3 w-3" />
                              {att.fileName}
                            </button>
                          ))}
                        </div>
                      )}
                      <p
                        className={`mt-1 text-[10px] ${
                          isMine ? 'text-white/75' : 'text-muted'
                        }`}
                      >
                        {formatDateTime(dm.createdAt)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
            {dmAttachments.length > 0 && (
              <div className="flex flex-wrap gap-1.5 bg-surface-subtle px-3 py-1.5 text-xs">
                {dmAttachments.map((att, idx) => (
                  <span
                    key={`${att.documentId}-${idx}`}
                    className="inline-flex items-center gap-1 rounded bg-primary-light px-2 py-0.5 text-primary"
                  >
                    <Paperclip className="h-3 w-3" />
                    {att.fileName}
                  </span>
                ))}
              </div>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if ((!dmInput.trim() && dmAttachments.length === 0) || !selectedPeerUserId)
                  return;
                sendDmMutation.mutate({
                  peerUserId: selectedPeerUserId,
                  content: dmInput.trim(),
                  attachments: dmAttachments,
                });
              }}
              className="flex items-center gap-2 border-t border-border p-3"
            >
              <label className="ph-btn ph-btn-ghost ph-btn-sm cursor-pointer px-2" title="Attach file">
                <Paperclip className="h-4 w-4" />
                <input
                  type="file"
                  className="hidden"
                  accept=".png,.jpg,.jpeg,.webp,.pdf,.txt,.csv"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      void handleAttachFile(f, 'dm');
                      e.target.value = '';
                    }
                  }}
                />
              </label>
              <Input
                value={dmInput}
                onChange={(e) => setDmInput(e.target.value)}
                placeholder="Write a direct message..."
              />
              <Button
                type="submit"
                disabled={(!dmInput.trim() && dmAttachments.length === 0) || !selectedPeerUserId}
                isLoading={sendDmMutation.isPending}
              >
                <Send className="h-4 w-4" />
                Send
              </Button>
            </form>
          </div>
        </div>
      )}

      {activeTab === 'tasks' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {TASK_COLUMNS.map((col) => {
            const colTasks = tasks.filter((t) => t.status === col.key);
            return (
              <div key={col.key} className="ph-card-padded flex flex-col gap-3">
                <div className="flex items-center justify-between border-b border-border pb-2">
                  <h3 className="text-sm font-semibold text-ink">{col.label}</h3>
                  <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-xs font-semibold text-muted">
                    {colTasks.length}
                  </span>
                </div>
                <div className="space-y-3">
                  {colTasks.length === 0 ? (
                    <p className="py-4 text-center text-xs text-muted">No tasks</p>
                  ) : (
                    colTasks.map((task) => {
                      const totalMins = (task.timeLogs || []).reduce(
                        (s, l) => s + (l.minutes || 0),
                        0
                      );
                      return (
                        <div
                          key={task._id}
                          className="space-y-2 rounded-xl border border-border bg-surface-subtle/40 p-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setActiveTask(task)}
                              className="text-left text-sm font-semibold text-ink hover:text-primary"
                            >
                              {task.title}
                            </button>
                            <StatusBadge status={task.priority} />
                          </div>
                          {task.description && (
                            <p className="line-clamp-2 text-xs text-muted">{task.description}</p>
                          )}
                          <div className="flex items-center justify-between text-[11px] text-muted">
                            <span>
                              {task.assigneeId ? formatFullName(task.assigneeId) : 'Unassigned'}
                            </span>
                            <span>
                              {task.subtasks?.length || 0} sub • {totalMins}m
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-muted">
                            <span>{task.dueDate ? formatDate(task.dueDate) : 'No due date'}</span>
                            <button
                              type="button"
                              onClick={() => setActiveTask(task)}
                              className="font-medium text-primary hover:underline"
                            >
                              Details
                            </button>
                          </div>
                          <Select
                            size="sm"
                            value={task.status}
                            onChange={(e) =>
                              updateTaskMutation.mutate({
                                id: task._id,
                                status: e.target.value,
                              })
                            }
                            options={TASK_COLUMNS.map((c) => ({
                              value: c.key,
                              label: c.label,
                            }))}
                            placeholder=""
                          />
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={channelModalOpen}
        onClose={() => setChannelModalOpen(false)}
        title="Create Collaboration Channel"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createChannelMutation.mutate(channelForm);
          }}
          className="space-y-4"
        >
          <Input
            label="Channel Name"
            required
            value={channelForm.name}
            onChange={(e) => setChannelForm((p) => ({ ...p, name: e.target.value }))}
            placeholder="e.g. product-launch"
          />
          <Select
            label="Channel Type"
            value={channelForm.type}
            onChange={(e) => setChannelForm((p) => ({ ...p, type: e.target.value }))}
            options={[
              { value: 'project', label: 'Project' },
              { value: 'department', label: 'Department' },
              { value: 'general', label: 'General' },
              { value: 'announcement', label: 'Announcement' },
            ]}
            placeholder=""
          />
          <Input
            label="Description"
            value={channelForm.description}
            onChange={(e) => setChannelForm((p) => ({ ...p, description: e.target.value }))}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setChannelModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={createChannelMutation.isPending}>
              Create Channel
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        title="Create Team Task"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createTaskMutation.mutate({
              title: taskForm.title,
              description: taskForm.description,
              ...(taskForm.assigneeId ? { assigneeId: taskForm.assigneeId } : {}),
              priority: taskForm.priority,
              ...(taskForm.dueDate ? { dueDate: taskForm.dueDate } : {}),
            });
          }}
          className="space-y-4"
        >
          <Input
            label="Task Title"
            required
            value={taskForm.title}
            onChange={(e) => setTaskForm((p) => ({ ...p, title: e.target.value }))}
            placeholder="e.g. Prepare Q4 compliance checklist"
          />
          <div>
            <label className="ph-label">Description</label>
            <textarea
              rows={2}
              className="ph-textarea"
              value={taskForm.description}
              onChange={(e) => setTaskForm((p) => ({ ...p, description: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Priority"
              value={taskForm.priority}
              onChange={(e) => setTaskForm((p) => ({ ...p, priority: e.target.value }))}
              options={[
                { value: 'low', label: 'Low' },
                { value: 'medium', label: 'Medium' },
                { value: 'high', label: 'High' },
                { value: 'urgent', label: 'Urgent' },
              ]}
              placeholder=""
            />
            <Input
              label="Due Date"
              type="date"
              value={taskForm.dueDate}
              onChange={(e) => setTaskForm((p) => ({ ...p, dueDate: e.target.value }))}
            />
          </div>
          {canLoadDirectory && (
            <Select
              label="Assignee"
              value={taskForm.assigneeId}
              onChange={(e) => setTaskForm((p) => ({ ...p, assigneeId: e.target.value }))}
              options={employeeOptions}
              placeholder="Unassigned"
            />
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setTaskModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={createTaskMutation.isPending}>
              Create Task
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(activeTask)}
        onClose={() => setActiveTask(null)}
        title={activeTask?.title || 'Task Details'}
        size="lg"
      >
        {activeTask && (
          <div className="space-y-5 text-sm">
            {activeTask.description && (
              <p className="text-muted">{activeTask.description}</p>
            )}

            <div className="space-y-2 border-t border-border pt-3">
              <p className="font-semibold text-ink">Subtasks</p>
              {(activeTask.subtasks || []).map((sub) => (
                <label key={sub._id} className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={sub.completed}
                    onChange={() =>
                      toggleSubtaskMutation.mutate({
                        id: activeTask._id,
                        subtaskId: sub._id,
                      })
                    }
                    className="h-4 w-4 rounded border-border text-primary"
                  />
                  <span className={sub.completed ? 'line-through text-muted' : 'text-ink'}>
                    {sub.title}
                  </span>
                </label>
              ))}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!subtaskInput.trim()) return;
                  addSubtaskMutation.mutate({
                    id: activeTask._id,
                    title: subtaskInput.trim(),
                  });
                }}
                className="flex gap-2 pt-1"
              >
                <Input
                  value={subtaskInput}
                  onChange={(e) => setSubtaskInput(e.target.value)}
                  placeholder="Add subtask..."
                />
                <Button type="submit" size="sm">
                  Add
                </Button>
              </form>
            </div>

            <div className="space-y-2 border-t border-border pt-3">
              <p className="flex items-center gap-1.5 font-semibold text-ink">
                <Clock className="h-4 w-4 text-primary" />
                Time Logs (Total:{' '}
                {(activeTask.timeLogs || []).reduce((s, l) => s + (l.minutes || 0), 0)} mins)
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  logTimeMutation.mutate({
                    id: activeTask._id,
                    minutes: Number(timeMinutes) || 30,
                    note: timeNote,
                  });
                }}
                className="flex flex-wrap items-center gap-2"
              >
                <Input
                  type="number"
                  min="1"
                  containerClassName="w-28"
                  value={timeMinutes}
                  onChange={(e) => setTimeMinutes(e.target.value)}
                  placeholder="Mins"
                />
                <Input
                  containerClassName="flex-1"
                  value={timeNote}
                  onChange={(e) => setTimeNote(e.target.value)}
                  placeholder="Work note..."
                />
                <Button type="submit" size="sm" variant="secondary">
                  Log Time
                </Button>
              </form>
            </div>

            <div className="space-y-2 border-t border-border pt-3">
              <p className="font-semibold text-ink">Comments</p>
              <div className="max-h-36 space-y-2 overflow-y-auto">
                {(activeTask.comments || []).map((c, idx) => (
                  <div key={c._id || idx} className="rounded-lg bg-surface-subtle p-2 text-xs">
                    <span className="font-semibold text-ink">{c.authorName}: </span>
                    <span className="text-muted">{c.text}</span>
                  </div>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!commentInput.trim()) return;
                  addCommentMutation.mutate({
                    id: activeTask._id,
                    text: commentInput.trim(),
                  });
                }}
                className="flex gap-2"
              >
                <Input
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  placeholder="Write a comment..."
                />
                <Button type="submit" size="sm">
                  Post
                </Button>
              </form>
            </div>
          </div>
        )}
      </Modal>

      {activeTab === 'meetings' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {(meetingsQuery.data?.data?.meetings || []).length === 0 ? (
            <div className="ph-empty-state md:col-span-2 lg:col-span-3">
              <p className="text-sm font-medium text-ink">No meetings scheduled</p>
              <p className="mt-1 text-xs text-muted">
                Schedule team standups, interviews, or 1-on-1s with instant WebRTC huddle rooms.
              </p>
            </div>
          ) : (
            (meetingsQuery.data?.data?.meetings || []).map((m) => (
              <div key={m._id} className="ph-card-padded space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-ink">{m.title}</h3>
                    <p className="text-xs text-muted">
                      {formatDateTime(m.startTime)} → {formatDateTime(m.endTime)}
                    </p>
                  </div>
                  <StatusBadge status={m.status} />
                </div>
                {m.description && <p className="text-xs text-muted">{m.description}</p>}
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={m.meetingType} />
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      setHuddleState({
                        open: true,
                        roomId: m.huddleRoomId || m._id,
                        title: m.title,
                      })
                    }
                  >
                    <Video className="h-3.5 w-3.5" />
                    Join Huddle
                  </Button>
                  {m.status === 'scheduled' && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        meetingStatusMutation.mutate({ id: m._id, status: 'completed' })
                      }
                    >
                      Complete
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      <Modal
        isOpen={meetingModalOpen}
        onClose={() => setMeetingModalOpen(false)}
        title="Schedule Team Meeting / Interview"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMeetingMutation.mutate({
              title: meetingForm.title,
              meetingType: meetingForm.meetingType,
              startTime: new Date(meetingForm.startTime).toISOString(),
              endTime: new Date(meetingForm.endTime).toISOString(),
              description: meetingForm.description,
            });
          }}
          className="space-y-4"
        >
          <Input
            label="Meeting Title"
            required
            value={meetingForm.title}
            onChange={(e) => setMeetingForm((p) => ({ ...p, title: e.target.value }))}
            placeholder="e.g. Weekly Engineering Standup"
          />
          <Select
            label="Meeting Type"
            value={meetingForm.meetingType}
            onChange={(e) =>
              setMeetingForm((p) => ({ ...p, meetingType: e.target.value }))
            }
            options={[
              { value: 'standup', label: 'Standup' },
              { value: 'project', label: 'Project Sync' },
              { value: 'one_on_one', label: '1-on-1' },
              { value: 'interview', label: 'Candidate Interview' },
              { value: 'all_hands', label: 'All Hands' },
            ]}
            placeholder=""
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Start Time"
              type="datetime-local"
              required
              value={meetingForm.startTime}
              onChange={(e) =>
                setMeetingForm((p) => ({ ...p, startTime: e.target.value }))
              }
            />
            <Input
              label="End Time"
              type="datetime-local"
              required
              value={meetingForm.endTime}
              onChange={(e) => setMeetingForm((p) => ({ ...p, endTime: e.target.value }))}
            />
          </div>
          <Input
            label="Agenda / Description"
            value={meetingForm.description}
            onChange={(e) =>
              setMeetingForm((p) => ({ ...p, description: e.target.value }))
            }
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setMeetingModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" isLoading={createMeetingMutation.isPending}>
              Schedule Meeting
            </Button>
          </div>
        </form>
      </Modal>

      <HuddleModal
        isOpen={huddleState.open}
        onClose={() => setHuddleState({ open: false, roomId: '', title: '' })}
        roomId={huddleState.roomId}
        roomTitle={huddleState.title}
        wsRef={wsRef}
        userName={formatFullName(employee || user)}
      />
    </div>
  );
};

export default WorkspaceHubPage;
