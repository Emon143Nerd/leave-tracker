import * as employeesService from './employees.service.js';
import { requireFields, parseEnum, parseId } from '../../lib/validate.js';
import { AppError } from '../../lib/errors.js';

export async function list(req, res) {
  const employees = await employeesService.listEmployees();
  res.json(employees);
}

export async function create(req, res) {
  requireFields(req.body, ['name', 'email', 'password']);
  const { name, email, password, department } = req.body;

  // Role is optional and defaults to EMPLOYEE, so creating a manager
  // has to be deliberate rather than a typo.
  const role = req.body.role
    ? parseEnum(req.body.role, ['EMPLOYEE', 'MANAGER'], 'role')
    : 'EMPLOYEE';

  const employee = await employeesService.createEmployee({
    name, email, password, role, department,
  });

  // 201 Created, not 200: a new resource now exists.
  res.status(201).json(employee);
}

export async function update(req, res) {
  const id = parseId(req.params.id);
  const changes = {};

  // Partial update: only fields actually sent are changed. Email and
  // password are deliberately not editable here.
  if (req.body.name !== undefined) {
    const name = String(req.body.name).trim();
    if (!name) throw new AppError(400, 'name cannot be empty');
    changes.name = name;
  }

  if (req.body.department !== undefined) {
    const department = String(req.body.department ?? '').trim();
    changes.department = department || null;
  }

  if (req.body.role !== undefined) {
    // Stops the last manager from demoting themselves and leaving
    // nobody able to approve anything.
    if (id === req.user.id) {
      throw new AppError(400, 'You cannot change your own role');
    }
    changes.role = parseEnum(req.body.role, ['EMPLOYEE', 'MANAGER'], 'role');
  }

  if (!Object.keys(changes).length) {
    throw new AppError(400, 'Nothing to update: send name, department or role');
  }

  const employee = await employeesService.updateEmployee(id, changes);
  res.json(employee);
}

export async function remove(req, res) {
  await employeesService.deleteEmployee(parseId(req.params.id), req.user.id);
  // 204 No Content: it worked, and there is nothing left to return.
  res.status(204).end();
}
