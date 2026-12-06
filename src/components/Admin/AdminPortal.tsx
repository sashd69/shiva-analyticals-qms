import React, { useState, useEffect } from 'react';
import { 
  Home, 
  Users, 
  Settings, 
  BarChart3, 
  Shield,
  Database,
  Search,
  UserIcon,
  LogOut,
  FlaskConical,
  Plus,
  Edit,
  Eye,
  Trash2,
  Filter,
  Download,
  UserPlus,
  Building,
  DollarSign,
  Activity,
  TrendingUp,
  FileText,
  Clock,
  CheckCircle,
  AlertCircle,
  Key
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { NotificationContainer } from '../Common/Notification';
import { useNotifications } from '../../hooks/useNotifications';
import UserManagement from './UserManagement';
import DepartmentManagement from './DepartmentManagement';
import SystemConfiguration from './SystemConfiguration';
import Header from '../Layout/Header';
import EmployeeLoginTable from './EmployeeLoginTable';
import { User, SystemConfig, AuditLog } from '../../types';
import { userService } from '../../services/database';
import { api, apiEnabled } from '../../services/api';

const AdminPortal: React.FC = () => {
  const { state, logout, requireDepartmentSelection } = useAuth();
  const [activeSection, setActiveSection] = useState('dashboard');
  const { notifications, removeNotification, showSuccess, showError, showInfo } = useNotifications();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<any>(null);
  const [audit, setAudit] = useState<any[]>([]);

  const loadUsers = () => api.adminUsers().then(setUsers as any).catch(() => showError('Could not load users from the server'));
  const loadOverview = () => api.adminOverview().then(setOverview).catch(() => undefined);

  useEffect(() => {
    if (!apiEnabled) return;
    loadUsers();
    loadOverview();
  }, []);

  useEffect(() => {
    if (apiEnabled && activeSection === 'audit') api.adminAudit().then(setAudit).catch(() => showError('Could not load the audit log'));
    if (apiEnabled && (activeSection === 'dashboard' || activeSection === 'analytics' || activeSection === 'departments')) loadOverview();
  }, [activeSection]);
  
  // Check if department is selected
  // Admin users don't need to select a department
  
  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: Home },
    { id: 'users', label: 'User Management', icon: Users },
    { id: 'departments', label: 'Departments', icon: Building },
    { id: 'credentials', label: 'Login Credentials', icon: Key },
    { id: 'system', label: 'System Config', icon: Settings },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'audit', label: 'Audit Logs', icon: Shield },
  ];

  // User management handlers
  const handleCreateUser = async (userData: Omit<User, 'id' | 'createdAt'> & { password?: string }) => {
    if (apiEnabled) {
      await api.adminCreateUser({ ...userData, email: userData.email, password: userData.password });
      await loadUsers();
      return;
    }
    const newUser: User = {
      ...userData,
      id: (users.length + 1).toString(),
      createdAt: new Date().toISOString()
    };
    setUsers(prev => [...prev, newUser]);
    
    // Log audit action
    console.log('AUDIT LOG: User created', { userId: newUser.id, action: 'CREATE_USER', by: state.user?.id });
  };

  const handleUpdateUser = async (userId: string, userData: Partial<User> & { password?: string }) => {
    if (apiEnabled) {
      await api.adminUpdateUser(userId, { ...userData, password: userData.password || undefined });
      await loadUsers();
      return;
    }
    setUsers(prev => prev.map(user => 
      user.id === userId ? { ...user, ...userData } : user
    ));
    
    // Log audit action
    console.log('AUDIT LOG: User updated', { userId, action: 'UPDATE_USER', by: state.user?.id });
  };

  const handleDeleteUser = async (userId: string) => {
    if (apiEnabled) {
      await api.adminDeleteUser(userId);
      await loadUsers();
      return;
    }
    const user = users.find(u => u.id === userId);
    setUsers(prev => prev.filter(user => user.id !== userId));
    
    // Log audit action
    console.log('AUDIT LOG: User deleted', { userId, action: 'DELETE_USER', by: state.user?.id });
  };

  // Notification handler
  const showNotification = (type: string, title: string, message?: string) => {
    switch (type) {
      case 'success':
        showSuccess(title, message);
        break;
      case 'error':
        showError(title, message);
        break;
      case 'info':
        showInfo(title, message);
        break;
      default:
        showInfo(title, message);
    }
  };

  const renderDashboard = () => (
    <div className="space-y-6">
      <div className="bg-black rounded-xl p-8 text-white">
        <h1 className="text-3xl font-bold mb-2">Admin Dashboard</h1>
        <p className="text-gray-300 text-lg">
          System overview and management tools
        </p>
      </div>
      
      {apiEnabled ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <div className="flex items-center justify-between mb-4">
                <Users className="h-8 w-8 text-black" />
                {(overview?.newUsersThisWeek ?? 0) > 0 && <span className="text-green-600 text-sm font-medium">+{overview.newUsersThisWeek} this week</span>}
              </div>
              <h3 className="text-2xl font-bold text-gray-900">{overview?.totalUsers ?? 0}</h3>
              <p className="text-gray-600">Total Users ({overview?.activeUsers ?? 0} active)</p>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <div className="flex items-center justify-between mb-4"><FileText className="h-8 w-8 text-black" /></div>
              <h3 className="text-2xl font-bold text-gray-900">{overview?.totalQuotes ?? 0}</h3>
              <p className="text-gray-600">Total Quotes</p>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <div className="flex items-center justify-between mb-4"><Activity className="h-8 w-8 text-black" /></div>
              <h3 className="text-2xl font-bold text-gray-900">{overview?.totalContacts ?? 0}</h3>
              <p className="text-gray-600">Customer Contacts</p>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <div className="flex items-center justify-between mb-4"><DollarSign className="h-8 w-8 text-black" /></div>
              <h3 className="text-2xl font-bold text-gray-900">₹{Math.round(overview?.totalRevenue ?? 0).toLocaleString('en-IN')}</h3>
              <p className="text-gray-600">Approved Revenue</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-4">Recent Activity</h3>
              <div className="space-y-3">
                {(overview?.recentActivity ?? []).length === 0 && <p className="text-sm text-gray-500">No activity yet.</p>}
                {(overview?.recentActivity ?? []).map((a: any, i: number) => (
                  <div key={i} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div>
                      <div className="font-medium text-gray-900">{a.action}</div>
                      <div className="text-sm text-gray-600">{a.user} · {a.module}</div>
                    </div>
                    <div className="text-xs text-gray-500">{new Date(a.at + 'Z').toLocaleTimeString()}</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-4">Users by role</h3>
              <div className="space-y-3">
                {Object.entries(overview?.usersByRole ?? {}).map(([role, count]) => (
                  <div key={role} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="font-medium text-gray-900 capitalize">{role}</div>
                    <div className="text-sm text-gray-600">{String(count)} users</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      ) : (
        <>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <Users className="h-8 w-8 text-black" />
            <span className="text-green-600 text-sm font-medium">+5%</span>
          </div>
          <h3 className="text-2xl font-bold text-gray-900">45</h3>
          <p className="text-gray-600">Total Users</p>
        </div>
        
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <FileText className="h-8 w-8 text-black" />
            <span className="text-green-600 text-sm font-medium">+12%</span>
          </div>
          <h3 className="text-2xl font-bold text-gray-900">1,234</h3>
          <p className="text-gray-600">Total Quotes</p>
        </div>
        
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <Activity className="h-8 w-8 text-black" />
            <span className="text-green-600 text-sm font-medium">98.5%</span>
          </div>
          <h3 className="text-2xl font-bold text-gray-900">Online</h3>
          <p className="text-gray-600">System Status</p>
        </div>
        
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <DollarSign className="h-8 w-8 text-black" />
            <span className="text-green-600 text-sm font-medium">+18%</span>
          </div>
          <h3 className="text-2xl font-bold text-gray-900">$1.2M</h3>
          <h3 className="text-2xl font-bold text-gray-900">₹10Cr</h3>
          <p className="text-gray-600">Total Revenue</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">Recent Activity</h3>
          <div className="space-y-3">
              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div>
                  <div className="font-medium text-gray-900">User Management</div>
                  <div className="text-sm text-gray-600">admin@analytica.com</div>
                </div>
                <div className="text-xs text-gray-500">
                  {new Date().toLocaleTimeString()}
                </div>
              </div>
              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div>
                  <div className="font-medium text-gray-900">System Configuration</div>
                  <div className="text-sm text-gray-600">admin@analytica.com</div>
                </div>
                <div className="text-xs text-gray-500">
                  {new Date().toLocaleTimeString()}
                </div>
              </div>
              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div>
                  <div className="font-medium text-gray-900">Department Update</div>
                  <div className="text-sm text-gray-600">admin@analytica.com</div>
                </div>
                <div className="text-xs text-gray-500">
                  {new Date().toLocaleTimeString()}
                </div>
              </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">Department Overview</h3>
          <div className="space-y-3">
            {['Food and agriculture', 'Ores and minerals', 'Materials', 'Environmental', 'Pharmaceutical'].map((dept) => (
              <div key={dept} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="font-medium text-gray-900">{dept}</div>
                <div className="text-sm text-gray-600">
                  {Math.floor(Math.random() * 10) + 5} users
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
        </>
      )}
    </div>
  );
  const renderContent = () => {
    switch (activeSection) {
      case 'dashboard':
        return renderDashboard();
      case 'users':
        return (
          <UserManagement
            users={users}
            onCreateUser={handleCreateUser}
            onUpdateUser={handleUpdateUser}
            onDeleteUser={handleDeleteUser}
            onShowNotification={showNotification}
          />
        );
      case 'departments':
        if (apiEnabled) {
          return (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Departments</h1>
                <p className="text-gray-600 mt-1">The five laboratory departments and how many people are working in each</p>
              </div>
              <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-3">
                {(overview?.departments ?? []).map((d: any) => (
                  <div key={d.name} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="font-medium text-gray-900">{d.name}</div>
                    <div className="text-sm text-gray-600">{d.users} active sales staff</div>
                  </div>
                ))}
              </div>
            </div>
          );
        }
        return (
          <DepartmentManagement onShowNotification={showNotification} />
        );
      case 'credentials':
        if (apiEnabled) {
          return (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Login Accounts</h1>
                <p className="text-gray-600 mt-1">Passwords are stored hashed and cannot be viewed. Use reset to set a new one.</p>
              </div>
              <div className="bg-white rounded-xl border border-gray-200 p-6 overflow-x-auto">
                <table className="w-full text-left">
                  <thead><tr className="border-b border-gray-200 text-sm text-gray-600"><th className="py-2">Email</th><th className="py-2">Role</th><th className="py-2">Status</th><th className="py-2">Last sign-in</th><th className="py-2"></th></tr></thead>
                  <tbody>
                    {users.map((u: any) => (
                      <tr key={u.id} className="border-b border-gray-100">
                        <td className="py-3 text-gray-900">{u.email}</td>
                        <td className="py-3 text-gray-900 capitalize">{u.role}</td>
                        <td className="py-3"><span className={`px-2 py-1 rounded-full text-xs font-medium ${u.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-200 text-gray-700'}`}>{u.isActive ? 'Active' : 'Disabled'}</span></td>
                        <td className="py-3 text-gray-600 text-sm">{u.lastLogin ? new Date(u.lastLogin + 'Z').toLocaleString() : 'Never'}</td>
                        <td className="py-3 text-right">
                          <button
                            className="text-blue-600 hover:underline text-sm"
                            onClick={async () => {
                              const pw = window.prompt(`New password for ${u.email} (8+ characters):`);
                              if (!pw) return;
                              try { await api.adminUpdateUser(u.id, { password: pw }); showSuccess('Password reset', u.email); }
                              catch (e) { showError('Could not reset password', e instanceof Error ? e.message : undefined); }
                            }}
                          >Reset password</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        }
        return (
          <EmployeeLoginTable />
        );
      case 'system':
        if (apiEnabled) {
          return (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">System Configuration</h1>
                <p className="text-gray-600 mt-1">Rules the server enforces</p>
              </div>
              <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-3">
                {[
                  ['Sign-in token lifetime', '8 hours'],
                  ['Minimum password length', '8 characters'],
                  ['Password storage', 'PBKDF2-SHA256, 100,000 iterations, random salt'],
                  ['Self-service sign-up roles', 'Sales and Support'],
                  ['Tax applied on quotations', 'CGST 9% + SGST 9%, IGST 18%, or LUT 0%'],
                  ['Database', 'SQL Server']
                ].map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="font-medium text-gray-900">{k}</div>
                    <div className="text-sm text-gray-600">{v}</div>
                  </div>
                ))}
              </div>
            </div>
          );
        }
        return (
          <SystemConfiguration onShowNotification={showNotification} />
        );
      case 'analytics':
        if (apiEnabled) {
          return (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">System Analytics</h1>
                <p className="text-gray-600 mt-1">Usage of the portal, from the database</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[['Users', overview?.totalUsers], ['Quotations', overview?.totalQuotes], ['Contacts', overview?.totalContacts]].map(([k, v]) => (
                  <div key={String(k)} className="bg-white rounded-xl border border-gray-200 p-6">
                    <h3 className="text-2xl font-bold text-gray-900">{v ?? 0}</h3>
                    <p className="text-gray-600">{k}</p>
                  </div>
                ))}
              </div>
            </div>
          );
        }
        return (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">System Analytics</h1>
              <p className="text-gray-600 mt-1">Performance metrics and usage statistics</p>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
              <BarChart3 className="h-16 w-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">Analytics Dashboard</h3>
              <p className="text-gray-600">Detailed analytics coming soon...</p>
            </div>
          </div>
        );
      case 'audit':
        return (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Audit Logs</h1>
                <p className="text-gray-600 mt-1">System activity and security logs</p>
              </div>
              <button
                onClick={() => showInfo('Export Started', 'Audit logs are being exported...')}
                className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg flex items-center transition-colors duration-200"
              >
                <Download className="h-4 w-4 mr-2" />
                Export Logs
              </button>
            </div>

            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Timestamp</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">User</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Action</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Module</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {apiEnabled && audit.length === 0 && (
                      <tr><td colSpan={5} className="py-6 px-4 text-gray-500">No activity recorded yet.</td></tr>
                    )}
                    {apiEnabled && audit.map(row => (
                      <tr key={row.id} className="border-b border-gray-100 hover:bg-gray-50">
                        <td className="py-3 px-4 text-gray-900 whitespace-nowrap">{new Date(row.timestamp + 'Z').toLocaleString()}</td>
                        <td className="py-3 px-4 text-gray-900">{row.userEmail}</td>
                        <td className="py-3 px-4 text-gray-900">{row.action}{row.details ? <span className="text-gray-500"> · {row.details}</span> : null}</td>
                        <td className="py-3 px-4 text-gray-900">{row.module}</td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${row.success ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                            {row.success ? 'Success' : 'Failed'}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {!apiEnabled && (<>
                    <tr className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4 text-gray-900">
                        {new Date().toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-gray-900">admin@analytica.com</td>
                      <td className="py-3 px-4 text-gray-900">User Management</td>
                      <td className="py-3 px-4 text-gray-900">Administration</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                          Success
                        </span>
                      </td>
                    </tr>
                    <tr className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4 text-gray-900">
                        {new Date().toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-gray-900">admin@analytica.com</td>
                      <td className="py-3 px-4 text-gray-900">System Configuration</td>
                      <td className="py-3 px-4 text-gray-900">Administration</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                          Success
                        </span>
                      </td>
                    </tr>
                    <tr className="border-b border-gray-100 hover:bg-gray-50">
                        <td className="py-3 px-4 text-gray-900">
                          {new Date().toLocaleString()}
                        </td>
                        <td className="py-3 px-4 text-gray-900">admin@analytica.com</td>
                        <td className="py-3 px-4 text-gray-900">Department Management</td>
                        <td className="py-3 px-4 text-gray-900">Administration</td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                            Success
                          </span>
                        </td>
                      </tr>
                    </>)}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Header 
        title="Admin Portal"
        onNavigateHome={() => setActiveSection('dashboard')}
        selectedDepartment={state.selectedDepartment}
        activeSection={activeSection}
        onSectionChange={setActiveSection}
      />
      
      {/* Main Content */}
      <main className="mt-16 p-8">
        <div className="max-w-7xl mx-auto">
          {renderContent()}
        </div>
      </main>

      {/* Notifications */}
      <NotificationContainer
        notifications={notifications}
        onClose={removeNotification}
      />
    </div>
  );
};

export default AdminPortal;