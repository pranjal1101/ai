import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Pagination from '../../components/common/Pagination';
import StatusBadge from '../../components/common/StatusBadge';
import TaskForm from '../../components/forms/TaskForm';
import AppHeader from '../../components/layout/AppHeader';
import { useAuth } from '../../hooks/useAuth';
import { fetchCompanies } from '../../services/companyService';
import { fetchLeads } from '../../services/leadService';
import {
  assignTask,
  createTask,
  fetchEligibleTaskAssignees,
  fetchTasks,
  updateTask,
  updateTaskStatus,
} from '../../services/taskService';
import {
  buildTaskListQuery,
  extractApiErrorMessage,
  isTaskOverdue,
  TASK_STATUSES,
} from '../../utils/crmHelpers';

const INITIAL_FILTERS = {
  search: '',
  status: '',
  assignedTo: '',
  dueFrom: '',
  dueTo: '',
  overdue: false,
  sortBy: 'dueDate',
  sortOrder: 'asc',
  page: 1,
  limit: 10,
};

function formatDate(iso) {
  if (!iso) {
    return 'No due date';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return date.toLocaleDateString();
}

export default function TasksPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'Admin';
  const canCreateOrEdit = isAdmin || user?.role === 'Sales Representative';

  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [tasks, setTasks] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [leads, setLeads] = useState([]);
  const [assignees, setAssignees] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [busyTaskId, setBusyTaskId] = useState('');

  const loadTasks = useCallback(async (activeFilters) => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const res = await fetchTasks(buildTaskListQuery(activeFilters));
      setTasks(res.data?.items || []);
      setPagination(res.data?.pagination || null);
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Failed to load tasks.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      fetchTasks(buildTaskListQuery(INITIAL_FILTERS)),
      canCreateOrEdit
        ? fetchCompanies({ limit: 100, sortBy: 'name', sortOrder: 'asc' })
        : Promise.resolve({ data: { items: [] } }),
      canCreateOrEdit
        ? fetchLeads({ limit: 100, sortBy: 'title', sortOrder: 'asc' })
        : Promise.resolve({ data: { items: [] } }),
      isAdmin
        ? fetchEligibleTaskAssignees()
        : Promise.resolve({ data: { assignees: [] } }),
    ])
      .then(([tasksRes, companiesRes, leadsRes, assigneesRes]) => {
        if (cancelled) return;
        setTasks(tasksRes.data?.items || []);
        setPagination(tasksRes.data?.pagination || null);
        setCompanies(companiesRes.data?.items || []);
        setLeads(leadsRes.data?.items || []);
        setAssignees(assigneesRes.data?.assignees || []);
      })
      .catch((error) => {
        if (cancelled) return;
        setErrorMessage(extractApiErrorMessage(error, 'Failed to load tasks.'));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [canCreateOrEdit, isAdmin]);

  function handleFilterSubmit(event) {
    event.preventDefault();
    const nextFilters = { ...filters, page: 1 };
    setFilters(nextFilters);
    loadTasks(nextFilters);
  }

  function handleDropdownFilter(name, value) {
    const nextFilters = { ...filters, [name]: value, page: 1 };
    setFilters(nextFilters);
    loadTasks(nextFilters);
  }

  function handleResetFilters() {
    setFilters(INITIAL_FILTERS);
    loadTasks(INITIAL_FILTERS);
  }

  function handlePageChange(nextPage) {
    const nextFilters = { ...filters, page: nextPage };
    setFilters(nextFilters);
    loadTasks(nextFilters);
  }

  async function handleCreateTask(payload) {
    setIsSubmitting(true);
    setFormError('');
    setFeedbackMessage('');
    try {
      const res = await createTask(payload);
      setShowCreateForm(false);
      setFeedbackMessage(
        `Task "${res.data?.task?.title}" created (${res.data?.task?.status}).`
      );
      await loadTasks(filters);
    } catch (error) {
      setFormError(extractApiErrorMessage(error, 'Failed to create task.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleUpdateTask(payload) {
    if (!editingTask) return;
    setIsSubmitting(true);
    setFormError('');
    setFeedbackMessage('');
    try {
      const res = await updateTask(editingTask._id, payload);
      setEditingTask(null);
      setFeedbackMessage(
        `Task "${res.data?.task?.title}" updated successfully.`
      );
      await loadTasks(filters);
    } catch (error) {
      setFormError(extractApiErrorMessage(error, 'Failed to update task.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleInlineStatusChange(taskId, nextStatus) {
    setBusyTaskId(taskId);
    setErrorMessage('');
    setFeedbackMessage('');
    try {
      const res = await updateTaskStatus(taskId, nextStatus);
      setFeedbackMessage(
        `Task "${res.data?.task?.title}" marked ${res.data?.task?.status}.`
      );
      await loadTasks(filters);
    } catch (error) {
      setErrorMessage(
        extractApiErrorMessage(error, 'Failed to update task status.')
      );
    } finally {
      setBusyTaskId('');
    }
  }

  async function handleInlineAssign(taskId, assignedTo) {
    if (!assignedTo) return;
    setBusyTaskId(taskId);
    setErrorMessage('');
    setFeedbackMessage('');
    try {
      const res = await assignTask(taskId, assignedTo);
      setFeedbackMessage(
        `Task "${res.data?.task?.title}" assigned to ${
          res.data?.task?.assignedTo?.name || 'selected user'
        }.`
      );
      await loadTasks(filters);
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Failed to assign task.'));
    } finally {
      setBusyTaskId('');
    }
  }

  return (
    <div className="mp-shell">
      <AppHeader />
      <main className="mp-main">
        <section className="mp-card">
          <div className="mp-section-header">
            <div>
              <h1 className="mp-heading">Tasks</h1>
              <p className="mp-lead">
                Manage follow-ups, assignments, due dates, and completion
                status.
              </p>
            </div>
            {canCreateOrEdit && (
              <button
                type="button"
                className="mp-btn mp-btn--primary"
                onClick={() => {
                  setFormError('');
                  setEditingTask(null);
                  setShowCreateForm((prev) => !prev);
                }}
              >
                {showCreateForm ? 'Close Form' : 'Add Task'}
              </button>
            )}
          </div>

          {user?.role === 'Sales Manager' && (
            <div className="mp-alert" role="status">
              Sales Manager team mapping is not enabled yet. Task visibility is
              restricted until team ownership is configured.
            </div>
          )}

          {feedbackMessage && (
            <div className="mp-alert mp-alert--success" role="status">
              {feedbackMessage}
            </div>
          )}

          {errorMessage && (
            <div className="mp-alert mp-alert--error" role="alert">
              {errorMessage}
            </div>
          )}

          {showCreateForm && canCreateOrEdit && (
            <div className="mp-subcard">
              <h2 className="mp-section-title">New Task</h2>
              <TaskForm
                key="create-task"
                companies={companies}
                leads={leads}
                assignees={assignees}
                showAssigneeField={isAdmin}
                submitLabel="Create Task"
                onSubmit={handleCreateTask}
                onCancel={() => setShowCreateForm(false)}
                isSubmitting={isSubmitting}
                serverError={formError}
              />
            </div>
          )}

          {editingTask && canCreateOrEdit && (
            <div className="mp-subcard">
              <h2 className="mp-section-title">
                Edit Task: {editingTask.title}
              </h2>
              <TaskForm
                key={`edit-task-${editingTask._id}`}
                initialValues={editingTask}
                companies={companies}
                leads={leads}
                assignees={assignees}
                showAssigneeField={isAdmin}
                isEdit
                submitLabel="Save Task Changes"
                onSubmit={handleUpdateTask}
                onCancel={() => setEditingTask(null)}
                isSubmitting={isSubmitting}
                serverError={formError}
              />
            </div>
          )}

          <form className="mp-filter-bar" onSubmit={handleFilterSubmit}>
            <div className="mp-field">
              <label className="mp-label" htmlFor="task-search">
                Search
              </label>
              <input
                id="task-search"
                type="search"
                className="mp-input"
                placeholder="Title or description..."
                value={filters.search}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, search: e.target.value }))
                }
              />
            </div>

            <div className="mp-field">
              <label className="mp-label" htmlFor="task-filter-status">
                Status
              </label>
              <select
                id="task-filter-status"
                className="mp-input"
                value={filters.status}
                onChange={(e) => handleDropdownFilter('status', e.target.value)}
              >
                <option value="">All statuses</option>
                {TASK_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>

            {isAdmin && (
              <div className="mp-field">
                <label className="mp-label" htmlFor="task-filter-assignee">
                  Assignee
                </label>
                <select
                  id="task-filter-assignee"
                  className="mp-input"
                  value={filters.assignedTo}
                  onChange={(e) =>
                    handleDropdownFilter('assignedTo', e.target.value)
                  }
                >
                  <option value="">All assignees</option>
                  {assignees.map((assignee) => (
                    <option key={assignee._id} value={assignee._id}>
                      {assignee.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="mp-field">
              <label className="mp-label" htmlFor="task-filter-due-from">
                Due From
              </label>
              <input
                id="task-filter-due-from"
                type="date"
                className="mp-input"
                value={filters.dueFrom}
                onChange={(e) =>
                  handleDropdownFilter('dueFrom', e.target.value)
                }
              />
            </div>

            <div className="mp-field">
              <label className="mp-label" htmlFor="task-filter-due-to">
                Due To
              </label>
              <input
                id="task-filter-due-to"
                type="date"
                className="mp-input"
                value={filters.dueTo}
                onChange={(e) => handleDropdownFilter('dueTo', e.target.value)}
              />
            </div>

            <div className="mp-field">
              <label className="mp-label" htmlFor="task-filter-overdue">
                Due State
              </label>
              <select
                id="task-filter-overdue"
                className="mp-input"
                value={filters.overdue ? 'true' : ''}
                onChange={(e) =>
                  handleDropdownFilter('overdue', e.target.value === 'true')
                }
              >
                <option value="">All due dates</option>
                <option value="true">Overdue only</option>
              </select>
            </div>

            <div className="mp-button-row mp-filter-actions">
              <button type="submit" className="mp-btn mp-btn--primary">
                Apply
              </button>
              <button
                type="button"
                className="mp-btn"
                onClick={handleResetFilters}
              >
                Reset
              </button>
            </div>
          </form>

          {isLoading ? (
            <p className="mp-muted">Loading tasks...</p>
          ) : tasks.length === 0 ? (
            <div className="mp-empty-state">
              <p className="mp-muted">No tasks match your current filters.</p>
            </div>
          ) : (
            <>
              <div className="mp-table-wrap">
                <table className="mp-table">
                  <thead>
                    <tr>
                      <th>Task</th>
                      <th>Company / Lead</th>
                      <th>Assignee</th>
                      <th>Due Date</th>
                      <th>Status</th>
                      {canCreateOrEdit && <th>Actions</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {tasks.map((task) => {
                      const overdue = isTaskOverdue(task);
                      const isRowBusy = busyTaskId === task._id;
                      return (
                        <tr key={task._id}>
                          <td>
                            <div className="mp-cell-primary">{task.title}</div>
                            {task.description && (
                              <div className="mp-cell-sub">
                                {task.description}
                              </div>
                            )}
                          </td>
                          <td>
                            {task.companyId ? (
                              <div>
                                <Link
                                  to={`/companies/${task.companyId._id}`}
                                  className="mp-link"
                                >
                                  {task.companyId.name}
                                </Link>
                              </div>
                            ) : null}
                            {task.leadId ? (
                              <div className="mp-cell-sub">
                                <Link
                                  to={`/leads/${task.leadId._id}`}
                                  className="mp-link"
                                >
                                  {task.leadId.title}
                                </Link>
                              </div>
                            ) : null}
                            {!task.companyId && !task.leadId && (
                              <span className="mp-muted">—</span>
                            )}
                          </td>
                          <td>
                            <div>{task.assignedTo?.name || 'Unassigned'}</div>
                            {isAdmin && assignees.length > 0 && (
                              <select
                                aria-label={`Reassign ${task.title}`}
                                className="mp-input mp-input--compact"
                                value={task.assignedTo?._id || ''}
                                disabled={isRowBusy}
                                onChange={(e) =>
                                  handleInlineAssign(task._id, e.target.value)
                                }
                              >
                                <option value="">Reassign...</option>
                                {assignees.map((assignee) => (
                                  <option
                                    key={assignee._id}
                                    value={assignee._id}
                                  >
                                    {assignee.name}
                                  </option>
                                ))}
                              </select>
                            )}
                          </td>
                          <td>
                            <div>{formatDate(task.dueDate)}</div>
                            {overdue && <StatusBadge status="Overdue" />}
                          </td>
                          <td>
                            <StatusBadge status={task.status} />
                          </td>
                          {canCreateOrEdit && (
                            <td>
                              <div className="mp-table-actions">
                                <select
                                  aria-label={`Change status for ${task.title}`}
                                  className="mp-input mp-input--compact"
                                  value={task.status}
                                  disabled={isRowBusy}
                                  onChange={(e) =>
                                    handleInlineStatusChange(
                                      task._id,
                                      e.target.value
                                    )
                                  }
                                >
                                  {TASK_STATUSES.map((status) => (
                                    <option key={status} value={status}>
                                      {status}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  className="mp-btn mp-btn--compact"
                                  disabled={isRowBusy}
                                  onClick={() => {
                                    setFormError('');
                                    setShowCreateForm(false);
                                    setEditingTask(task);
                                  }}
                                >
                                  Edit
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <Pagination
                pagination={pagination}
                onPageChange={handlePageChange}
              />
            </>
          )}
        </section>
      </main>
    </div>
  );
}
