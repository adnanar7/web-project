import { useNavigate, useParams } from 'react-router-dom'
import { tags, categories, Form, Field, Options, State, Title } from './common.jsx'
import { useSession, useData } from './hooks.jsx'
import { getTask, createTask, updateTask } from './taskService.js'

function localDate(value) {
  if (!value) return ''
  // datetime-local needs local time in the form YYYY-MM-DDTHH:mm.
  const date = new Date(value)
  const offsetMs = date.getTimezoneOffset() * 60000
  const localTime = new Date(date.getTime() - offsetMs)
  return localTime.toISOString().slice(0, 16)
}

export function Editor() {
  const { id } = useParams()
  const result = useData(id ? getTask : null, id)
  const { me } = useSession()
  if (!me.isVerified)
    return <div className="panel center">Admin verification is required to publish tasks.</div>

  return (
    <div className="stack narrow">
      <Title title={id ? 'Edit task' : 'Post a task'} back="/posted" backText="My tasks" />
      {id ? <State result={result}>{(task) => <TaskForm task={task} />}</State> : <TaskForm />}
    </div>
  )
}

function TaskForm({ task = {} }) {
  const { me, notify } = useSession()
  const navigate = useNavigate()
  const id = task._id
  const locked = task.claimsCount > 0
  if (id && task.poster._id !== me._id) return <p>Only the task owner can edit it.</p>

  async function save(body) {
    // FormData gives us strings. The API expects numbers, an array and an ISO date.
    if (!locked) {
      body.estimatedHours = Number(body.estimatedHours)
      body.maxClaims = Number(body.maxClaims)
      body.skillsRequired = tags(body.skillsRequired)
      body.deadline = new Date(body.deadline).toISOString()
    }
    const { data } = id ? await updateTask(id, body) : await createTask(body)
    notify(id ? 'Changes saved' : 'Task published')
    navigate('/tasks/' + data._id)
  }
  return (
    <Form
      onSave={save}
      className="panel"
      submit={id ? 'Save changes' : 'Publish task'}
      autoComplete="off"
    >
      <Field
        name="title"
        autoComplete="off"
        label="Task title"
        required
        minLength={5}
        maxLength={100}
        defaultValue={task.title}
      />
      <Field
        as="textarea"
        name="description"
        autoComplete="off"
        required
        label="Brief and deliverables"
        minLength={20}
        maxLength={2000}
        rows={6}
        defaultValue={task.description}
      />
      {locked ? (
        <p>Students have claimed this task. Only the title and brief can change.</p>
      ) : (
        <>
          <Field label="Category">
            <select name="category" defaultValue={task.category}>
              <Options values={categories} />
            </select>
          </Field>
          <Field
            label="Required skills (up to 8, comma separated)"
            name="skillsRequired"
            autoComplete="off"
            defaultValue={task.skillsRequired?.join(', ')}
          />
          <div className="pair">
            <Field
              type="number"
              name="estimatedHours"
              required
              min="1"
              max="40"
              label="Estimated hours"
              defaultValue={task.estimatedHours}
            />
            <Field
              type="number"
              min="1"
              max="5"
              name="maxClaims"
              required
              label="Claim slots"
              defaultValue={task.maxClaims || 1}
            />
          </div>
          <Field
            type="datetime-local"
            name="deadline"
            required
            min={localDate(Date.now())}
            label="Deadline (local time)"
            defaultValue={localDate(task.deadline)}
          />
        </>
      )}
    </Form>
  )
}
