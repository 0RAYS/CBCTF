package i18n

// K8SPod Kubernetes 资源的文案。每类资源一套，调用点直接引用该对象的键。
type K8SPod struct {
	CreateError string
	GetError    string
	NotFound    string
	DeleteError string
	RunError    string
}

type K8SPodLog struct {
	GetError string
}

type K8SPVC struct {
	GetError string
	NotFound string
}

type K8SService struct {
	CreateError string
	GetError    string
	NotFound    string
	DeleteError string
}

type K8SConfigMap struct {
	CreateError string
	DeleteError string
}

type K8SJob struct {
	CreateError string
}

type K8SNetworkPolicy struct {
	CreateError string
	DeleteError string
}

type K8SNamespace struct {
	GetError string
}

type K8SNode struct {
	GetError string
}

type K8SNetworkAttachmentDefinition struct {
	CreateError string
	DeleteError string
}

type K8SSubnet struct {
	CreateError string
	DeleteError string
}

type K8SVirtualMachine struct {
	CreateError string
	GetError    string
	NotFound    string
	DeleteError string
}

type K8SVirtualMachineInstance struct {
	GetError string
}

type K8SEndpointSlice struct {
	DeleteError string
}

type K8SIP struct {
	DeleteError string
}

type K8SVPC struct {
	CreateError string
	DeleteError string
}

type K8SGenerator struct {
	NotFound string
}

type K8SFrps struct {
	NotFound string
}

type K8SVictim struct {
	DeleteError string
}

type K8SVictimNetwork struct {
	DeleteError string
}

type K8SVictimRoot struct {
	GetError string
}

var K8S = struct {
	Pod                         K8SPod
	PodLog                      K8SPodLog
	PVC                         K8SPVC
	Service                     K8SService
	ConfigMap                   K8SConfigMap
	Job                         K8SJob
	NetworkPolicy               K8SNetworkPolicy
	Namespace                   K8SNamespace
	Node                        K8SNode
	NetworkAttachmentDefinition K8SNetworkAttachmentDefinition
	Subnet                      K8SSubnet
	VirtualMachine              K8SVirtualMachine
	VirtualMachineInstance      K8SVirtualMachineInstance
	EndpointSlice               K8SEndpointSlice
	IP                          K8SIP
	VPC                         K8SVPC
	Generator                   K8SGenerator
	Frps                        K8SFrps
	Victim                      K8SVictim
	VictimNetwork               K8SVictimNetwork
	VictimRoot                  K8SVictimRoot
}{
	Pod: K8SPod{
		CreateError: "k8s.pod.createError",
		GetError:    "k8s.pod.getError",
		NotFound:    "k8s.pod.notFound",
		DeleteError: "k8s.pod.deleteError",
		RunError:    "k8s.pod.runError",
	},
	PodLog: K8SPodLog{
		GetError: "k8s.podLog.getError",
	},
	PVC: K8SPVC{
		GetError: "k8s.pvc.getError",
		NotFound: "k8s.pvc.notFound",
	},
	Service: K8SService{
		CreateError: "k8s.service.createError",
		GetError:    "k8s.service.getError",
		NotFound:    "k8s.service.notFound",
		DeleteError: "k8s.service.deleteError",
	},
	ConfigMap: K8SConfigMap{
		CreateError: "k8s.configMap.createError",
		DeleteError: "k8s.configMap.deleteError",
	},
	Job: K8SJob{
		CreateError: "k8s.job.createError",
	},
	NetworkPolicy: K8SNetworkPolicy{
		CreateError: "k8s.networkPolicy.createError",
		DeleteError: "k8s.networkPolicy.deleteError",
	},
	Namespace: K8SNamespace{
		GetError: "k8s.namespace.getError",
	},
	Node: K8SNode{
		GetError: "k8s.node.getError",
	},
	NetworkAttachmentDefinition: K8SNetworkAttachmentDefinition{
		CreateError: "k8s.networkAttachmentDefinition.createError",
		DeleteError: "k8s.networkAttachmentDefinition.deleteError",
	},
	Subnet: K8SSubnet{
		CreateError: "k8s.subnet.createError",
		DeleteError: "k8s.subnet.deleteError",
	},
	VirtualMachine: K8SVirtualMachine{
		CreateError: "k8s.virtualMachine.createError",
		GetError:    "k8s.virtualMachine.getError",
		NotFound:    "k8s.virtualMachine.notFound",
		DeleteError: "k8s.virtualMachine.deleteError",
	},
	VirtualMachineInstance: K8SVirtualMachineInstance{
		GetError: "k8s.virtualMachineInstance.getError",
	},
	EndpointSlice: K8SEndpointSlice{
		DeleteError: "k8s.endpointSlice.deleteError",
	},
	IP: K8SIP{
		DeleteError: "k8s.ip.deleteError",
	},
	VPC: K8SVPC{
		CreateError: "k8s.vpc.createError",
		DeleteError: "k8s.vpc.deleteError",
	},
	Generator: K8SGenerator{
		NotFound: "k8s.generator.notFound",
	},
	Frps: K8SFrps{
		NotFound: "k8s.frps.notFound",
	},
	Victim: K8SVictim{
		DeleteError: "k8s.victim.deleteError",
	},
	VictimNetwork: K8SVictimNetwork{
		DeleteError: "k8s.victimNetwork.deleteError",
	},
	VictimRoot: K8SVictimRoot{
		GetError: "k8s.victimRoot.getError",
	},
}
